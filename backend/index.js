import 'dotenv/config';
import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import iconv from "iconv-lite";
import https from "https";
import { parse } from "csv-parse/sync";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

const scheduleCache = new Map();
const CACHE_TTL = 2 * 60 * 60 * 1000;

app.get("/api/schedule", async (req, res) => {
  const { groupId, firstDate, lastDate, groupName } = req.query;

  if (!groupId || !firstDate || !lastDate) {
    return res.status(400).json({ error: "Missing required query parameters" });
  }

  const cacheKey = `${groupId}_${firstDate}_${lastDate}_${groupName || 'all'}`;

  if (scheduleCache.has(cacheKey)) {
    const cachedData = scheduleCache.get(cacheKey);
    if (Date.now() - cachedData.timestamp < CACHE_TTL) {
      return res.json({ ok: true, lessons: cachedData.lessons, legend: cachedData.legend || [] });
    } else {
      scheduleCache.delete(cacheKey);
    }
  }

  const apiUrl = `https://cist2.nure.ua/ias/app/tt/WEB_IAS_TT_GNR_RASP.GEN_GROUP_POTOK_RASP?ATypeDoc=3&Aid_group=${groupId}&Aid_potok=0&ADateStart=${firstDate}&ADateEnd=${lastDate}&AMultiWorkSheet=0`;

  try {

    const response = await fetch(apiUrl, {
      agent: httpsAgent,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });

    if (!response.ok) {
      throw new Error(`CIST API status: ${response.status}`);
    }

    const buffer = await response.arrayBuffer();
    const decodedText = iconv.decode(Buffer.from(buffer), "win1251");

    if (!decodedText || decodedText.trim() === '') {
      return res.json({ ok: true, lessons: [] });
    }

    let records = parse(decodedText, {
      columns: true,
      skip_empty_lines: true,
      delimiter: ','
    });

    // Fetch HTML for the legend because CSV doesn't contain it
    const htmlUrl = `https://cist2.nure.ua/ias/app/tt/WEB_IAS_TT_GNR_RASP.GEN_GROUP_POTOK_RASP?ATypeDoc=1&Aid_group=${groupId}&Aid_potok=0&ADateStart=${firstDate}&ADateEnd=${lastDate}&AMultiWorkSheet=0`;
    const htmlResponse = await fetch(htmlUrl, {
      agent: httpsAgent,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    });
    
    const htmlBuffer = await htmlResponse.arrayBuffer();
    const htmlText = iconv.decode(Buffer.from(htmlBuffer), "win1251");
    
    const legend = [];
    const legendRegex = /<td class="name"><a[^>]*>(.*?)<\/a><\/td><td>([\s\S]*?)<\/td><\/tr>/g;
    let match;
    while ((match = legendRegex.exec(htmlText)) !== null) {
      const shortName = match[1].trim();
      const fullNameRaw = match[2];
      const fullName = fullNameRaw.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      if (shortName && fullName) {
        legend.push({ shortName, fullName });
      }
    }

    if (groupName) {
      records = records.filter(record => {
        const title = record["Тема"] || "";
        return title.includes(groupName);
      });
    }

    const lessons = records.map(record => {
      const rawTitle = record["Тема"] || "";
      const [day, month, year] = (record["Дата начала"] || "01.01.1970").split(".");
      const [hour, minute, second] = (record["Время начала"] || "00:00:00").split(":");
      const startTimestamp = new Date(year, month - 1, day, hour, minute, second).getTime();
      const startTimeStr = (record["Время начала"] || "").substring(0, 5);
      const endTimeStr = (record["Время завершения"] || "").substring(0, 5);

      let typeName = "";
      const types = ["Пз", "Лк", "Лб", "Конс", "Ісп", "ІспКомб", "Екз", "Зал"];
      for (const t of types) {
        if (rawTitle.includes(` ${t} `)) {
           typeName = t;
           break;
        }
      }
      
      let subjectName = rawTitle;
      if (typeName) {
         subjectName = rawTitle.split(` ${typeName} `)[0];
      } else if (rawTitle.includes(" ")) {
         subjectName = rawTitle.split(" ").slice(0, -1).join(" ");
      }

      let auditoryName = "—";
      if (rawTitle.includes(" DL ") || rawTitle.includes(" Дист") || rawTitle.includes(" dl ")) {
         auditoryName = "Дист.";
      } else {
         const parts = rawTitle.split(" ");
         for (const p of parts) {
            if (/^\d{3}[а-яі]?$/.test(p) || p.startsWith("ауд.")) {
                auditoryName = p;
            }
         }
      }

      return {
        date: record["Дата начала"] || "",
        time: `${startTimeStr} - ${endTimeStr}`,
        subject: subjectName,
        teacher: "—",
        auditory: auditoryName,
        type: typeName,
        start_timestamp: startTimestamp / 1000,
      };
    });

    lessons.sort((a, b) => a.start_timestamp - b.start_timestamp);

    scheduleCache.set(cacheKey, {
      timestamp: Date.now(),
      lessons,
      legend
    });

    res.json({ ok: true, lessons, legend });

  } catch (err) {
    console.error("Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/group/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const response = await fetch("https://cist2.nure.ua/ias/app/tt/P_API_GROUP_JSON", { agent: httpsAgent });
    const buffer = await response.arrayBuffer();
    const decodedText = iconv.decode(Buffer.from(buffer), "win1251");
    const data = JSON.parse(decodedText);
    
    let foundName = null;
    const faculties = data.university?.faculties || [];
    for (const f of faculties) {
      for (const d of (f.directions || [])) {
        if (d.groups) {
          const g = d.groups.find(x => x.id == id);
          if (g) foundName = g.name;
        }
        if (d.specialities) {
          for (const s of d.specialities) {
            if (s.groups) {
              const g = s.groups.find(x => x.id == id);
              if (g) foundName = g.name;
            }
          }
        }
      }
    }
    if (foundName) {
      res.json({ ok: true, id, name: foundName });
    } else {
      res.status(404).json({ ok: false, error: "Group not found" });
    }
  } catch (err) {
    console.error("Error fetching group Info:", err.message);
    res.status(500).json({ error: err.message });
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

export default app;