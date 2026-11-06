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

const CIST_URL = (process.env.CIST_URL || "https://cist2.nure.ua/ias/app/tt").replace(/\/+$/, "");
const httpsAgent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });
const CIST_HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };
const CIST_ATTEMPTS = 3;
const CIST_TIMEOUT = 15_000;
const CIST_FULL_BUDGET = 25_000;
const CIST_FALLBACK_BUDGET = 6_000;
const CIST_COOLDOWN = 60_000;

const STORE_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").replace(/\/+$/, "");
const STORE_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const STORE_PREFIX = "nure:v1";
const STORE_TIMEOUT = 4_000;
const STORE_EXPIRE_SECONDS = 400 * 24 * 60 * 60;

const SCHEDULE_TTL = 2 * 60 * 60 * 1000;
const DIRECTORY_TTL = 12 * 60 * 60 * 1000;
const WARM_MIN_AGE = 10 * 60 * 1000;
const WARM_GROUP_IDS = (process.env.WARM_GROUP_IDS || "11881848")
  .split(",")
  .map((id) => id.trim())
  .filter((id) => /^\d{1,12}$/.test(id));

const DATE_RE = /^\d{2}\.\d{2}\.\d{4}$/;
const ID_RE = /^\d{1,12}$/;
const ONLINE_ROOM_RE = /^(dl(_\d+)?|дист\.?)$/i;
const GROUP_TOKEN_RE = /^[^\s;]+-\d+(?:,\d+)*(?:;[^\s;]+-\d+(?:,\d+)*)*$/;
const PAIR_STARTS = ["07:45", "09:30", "11:15", "13:10", "14:55", "16:40", "18:25", "20:10"];
const MAX_SEMESTERS = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let cistDownUntil = 0;

async function cistText(path, deadline = Date.now() + CIST_FULL_BUDGET) {
  let lastError = new Error("CIST did not answer in time");
  let unreachable = true;
  for (let attempt = 0; attempt < CIST_ATTEMPTS; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    try {
      const response = await fetch(`${CIST_URL}/${path}`, {
        agent: httpsAgent,
        headers: CIST_HEADERS,
        signal: AbortSignal.timeout(Math.min(CIST_TIMEOUT, remaining)),
      });
      if (response.ok) {
        cistDownUntil = 0;
        return iconv.decode(Buffer.from(await response.arrayBuffer()), "win1251");
      }
      lastError = new Error(`CIST API status: ${response.status}`);
      unreachable = response.status >= 500;
    } catch (err) {
      lastError = err;
      unreachable = true;
    }
    if (attempt < CIST_ATTEMPTS - 1) await sleep(Math.min(500 * (attempt + 1), Math.max(0, deadline - Date.now())));
  }
  if (unreachable) cistDownUntil = Date.now() + CIST_COOLDOWN;
  throw lastError;
}

const storeEnabled = Boolean(STORE_URL && STORE_TOKEN);

async function storeCommand(command) {
  const response = await fetch(STORE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${STORE_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(STORE_TIMEOUT),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(`Store: ${data.error || response.status}`);
  return data.result;
}

async function storeRead(key) {
  if (!storeEnabled) return null;
  try {
    const raw = await storeCommand(["GET", `${STORE_PREFIX}:${key}`]);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error("Store read failed:", err.message);
    return null;
  }
}

async function storeWrite(key, entry) {
  if (!storeEnabled) return;
  try {
    await storeCommand(["SET", `${STORE_PREFIX}:${key}`, JSON.stringify(entry), "EX", String(STORE_EXPIRE_SECONDS)]);
  } catch (err) {
    console.error("Store write failed:", err.message);
  }
}

const memory = new Map();
const inflight = new Map();

async function resolveSnapshot(key, freshFor, load) {
  let known = memory.get(key) ?? null;
  const stored = await storeRead(key);
  if (stored && (!known || stored.fetchedAt > known.fetchedAt)) known = stored;
  if (known) memory.set(key, known);

  if (known && Date.now() - known.fetchedAt < freshFor) return { ...known, stale: false };
  if (known && Date.now() < cistDownUntil) return { ...known, stale: true };

  try {
    const budget = known || Date.now() < cistDownUntil ? CIST_FALLBACK_BUDGET : CIST_FULL_BUDGET;
    const value = await load(Date.now() + budget, known?.value ?? null);
    const entry = { value, fetchedAt: Date.now() };
    memory.set(key, entry);
    await storeWrite(key, entry);
    return { ...entry, stale: false };
  } catch (err) {
    console.error(`CIST failed for ${key}:`, err.message);
    if (known) return { ...known, stale: true };
    throw err;
  }
}

function snapshot(key, freshFor, load) {
  const local = memory.get(key);
  if (local && Date.now() - local.fetchedAt < freshFor) return Promise.resolve({ ...local, stale: false });
  let pending = inflight.get(key);
  if (!pending) {
    pending = resolveSnapshot(key, freshFor, load).finally(() => inflight.delete(key));
    inflight.set(key, pending);
  }
  return pending;
}

const cleanText = (text) => text.replace(/\s+/g, " ").trim();
const longer = (a, b) => (b.length > a.length ? b : a);
const byName = (a, b) => a.name.localeCompare(b.name, "uk", { numeric: true });

const DIRECTORY_ENTRY_RE =
  /\{\s*"id"\s*:\s*(\d+)\s*,\s*"(short_name|name)"\s*:\s*"([^"]*)"(?:\s*,\s*"full_name"\s*:\s*"([^"]*)")?(?:\s*,\s*"(\w+)"\s*:\s*\[)?/g;

function scanDirectory(text) {
  return [...text.matchAll(DIRECTORY_ENTRY_RE)].map((match) => ({
    id: Number(match[1]),
    short: cleanText(match[3]),
    full: match[4] === undefined ? null : cleanText(match[4]),
    list: match[5] ?? null,
  }));
}

async function fetchGroups(deadline) {
  const groups = new Map();
  let faculty = "";
  for (const entry of scanDirectory(await cistText("P_API_GROUP_JSON", deadline))) {
    if (entry.list === "directions") faculty = longer(entry.short, entry.full ?? "");
    else if (!entry.list && entry.full === null && !groups.has(entry.id)) {
      groups.set(entry.id, { id: entry.id, name: entry.short, faculty });
    }
  }
  if (groups.size === 0) throw new Error("CIST returned an empty group directory");
  return [...groups.values()].sort(byName);
}

async function fetchTeachers(deadline) {
  const teachers = new Map();
  let department = "";
  for (const entry of scanDirectory(await cistText("P_API_PODR_JSON", deadline))) {
    if (entry.list === "teachers") department = entry.full || entry.short;
    else if (!entry.list && entry.full !== null && !teachers.has(entry.id)) {
      teachers.set(entry.id, { id: entry.id, name: entry.short, fullName: entry.full, department });
    }
  }
  if (teachers.size === 0) throw new Error("CIST returned an empty teacher directory");
  return [...teachers.values()].sort(byName);
}

const loadGroups = (freshFor = DIRECTORY_TTL) => snapshot("groups", freshFor, fetchGroups).then((entry) => entry.value);
const loadTeachers = (freshFor = DIRECTORY_TTL) =>
  snapshot("teachers", freshFor, fetchTeachers).then((entry) => entry.value);

function expandGroups(token) {
  return token
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const match = /^(.*-)(\d+(?:,\d+)+)$/.exec(part);
      return match ? match[2].split(",").map((n) => match[1] + n) : [part];
    });
}

function parseTopic(rawTopic) {
  const tokens = rawTopic.trim().split(/\s+/);
  const groupsToken = tokens.length > 2 && GROUP_TOKEN_RE.test(tokens.at(-1)) ? tokens.pop() : "";
  const [subject = "", type = "", ...roomTokens] = tokens;
  const rawRooms = roomTokens
    .join(" ")
    .split(",")
    .map((room) => room.trim())
    .filter(Boolean);
  const rooms = [...new Set(rawRooms.filter((room) => !ONLINE_ROOM_RE.test(room)))];
  return {
    subject,
    type,
    rooms,
    online: rawRooms.some((room) => ONLINE_ROOM_RE.test(room)),
    groups: groupsToken ? expandGroups(groupsToken) : [],
  };
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;?/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

const stripTags = (html) => cleanText(decodeEntities(html.replace(/<[^>]*>/g, "")));

const LEGEND_ROW_RE = /<td class="name"><a[^>]*>([\s\S]*?)<\/a><\/td>\s*<td>([\s\S]*?)<\/td>\s*<\/tr>/g;
const TEACHER_LINK_RE = /<a[^>]*P202_KAF:[\d.]+,[\d.]+,(\d+)[^>]*>([\s\S]*?)<\/a>/g;
const GROUP_LINK_RE = /<a[^>]*P201_GROUP[^>]*>([\s\S]*?)<\/a>/g;
const LEGEND_PART_RE = /^(.+?)\s*\((\d+)\)\s*-\s*(.*)$/;

function parseLegendBody(html) {
  const marked = stripTags(
    html
      .replace(TEACHER_LINK_RE, (_, id, name) => ` {T${id}|${stripTags(name)}} `)
      .replace(GROUP_LINK_RE, (_, name) => ` {G${stripTags(name)}} `),
  );
  const separator = marked.indexOf(" : ");
  if (separator === -1) return { title: marked, parts: [] };

  const parts = marked
    .slice(separator + 3)
    .split(":")
    .map((segment) => LEGEND_PART_RE.exec(segment.trim()))
    .filter(Boolean)
    .map(([, type, hours, body]) => {
      const teachers = new Map();
      for (const [, id, name] of body.matchAll(/\{T(\d+)\|([^}]*)\}/g)) {
        teachers.set(Number(id), { id: Number(id), name });
      }
      return {
        type: type.trim(),
        hours: Number(hours),
        groups: [...body.matchAll(/\{G([^}]*)\}/g)].flatMap(([, list]) => expandGroups(list)),
        teachers: [...teachers.values()],
      };
    });

  return { title: marked.slice(0, separator).replace(/^\*+/, "").trim(), parts };
}

function parseLegend(html) {
  const legend = [];
  for (const [, rawShort, body] of html.matchAll(LEGEND_ROW_RE)) {
    const shortName = stripTags(rawShort);
    if (!shortName) continue;
    const { title, parts } = parseLegendBody(body);
    legend.push({ shortName, title, fullName: stripTags(body), parts });
  }
  return legend;
}

function parseHeaderName(html) {
  const match = /<table class="header">[\s\S]*?<td>[^<:]*:\s*([^<]+)<\/td>/.exec(html);
  return match ? cleanText(decodeEntities(match[1])) : "";
}

function lessonTeachers(legend, subject, type, groupName) {
  const entry = legend.find((item) => item.shortName === subject);
  if (!entry) return [];
  const sameType = entry.parts.filter((part) => part.type === type);
  const forGroup = groupName ? sameType.filter((part) => part.groups.includes(groupName)) : [];
  const teachers = new Map();
  for (const part of forGroup.length > 0 ? forGroup : sameType) {
    for (const teacher of part.teachers) teachers.set(teacher.id, teacher);
  }
  return [...teachers.values()];
}

function buildLessons(records, { kind, id, name, legend }) {
  const merged = new Map();

  for (const record of records) {
    const topic = parseTopic(record["Тема"] || "");
    const date = record["Дата начала"] || "";
    const start = (record["Время начала"] || "").substring(0, 5);
    const end = (record["Время завершения"] || "").substring(0, 5);
    const key = `${date}|${start}|${topic.subject}|${topic.type}`;

    const existing = merged.get(key);
    if (existing) {
      existing.groups = [...new Set([...existing.groups, ...topic.groups])];
      existing.rooms = [...new Set([...existing.rooms, ...topic.rooms])];
      existing.online ||= topic.online;
      continue;
    }

    const [day, month, year] = (date || "01.01.1970").split(".").map(Number);
    const [hour, minute] = (start || "00:00").split(":").map(Number);
    const pairIndex = PAIR_STARTS.indexOf(start);

    merged.set(key, {
      date,
      time: `${start} - ${end}`,
      start,
      end,
      pair: pairIndex === -1 ? null : pairIndex + 1,
      subject: topic.subject,
      type: topic.type,
      rooms: topic.rooms,
      online: topic.online,
      groups: topic.groups,
      teachers:
        kind === "teacher"
          ? [{ id: Number(id), name }]
          : lessonTeachers(legend, topic.subject, topic.type, name),
      start_timestamp: new Date(year, month - 1, day, hour, minute).getTime() / 1000,
    });
  }

  return [...merged.values()]
    .map((lesson) => ({
      ...lesson,
      auditory: lesson.rooms.length > 0 ? lesson.rooms.join(", ") : lesson.online ? "Дист." : "—",
      teacher: lesson.teachers.map((teacher) => teacher.name).join(", ") || "—",
    }))
    .sort((a, b) => a.start_timestamp - b.start_timestamp || a.subject.localeCompare(b.subject, "uk"));
}

async function directoryName(kind, id) {
  try {
    const list = kind === "teacher" ? await loadTeachers() : await loadGroups();
    return list.find((item) => item.id === Number(id))?.name ?? "";
  } catch {
    return "";
  }
}

async function fetchSchedule(kind, id, firstDate, lastDate, deadline, previous) {
  const target =
    kind === "teacher"
      ? `GEN_TEACHER_KAF_RASP?ATypeDoc=%DOC%&Aid_sotr=${id}&Aid_kaf=0`
      : `GEN_GROUP_POTOK_RASP?ATypeDoc=%DOC%&Aid_group=${id}&Aid_potok=0`;
  const url = (doc) =>
    `WEB_IAS_TT_GNR_RASP.${target.replace("%DOC%", doc)}&ADateStart=${firstDate}&ADateEnd=${lastDate}&AMultiWorkSheet=0`;

  const csv = await cistText(url(3), deadline);
  const html = await cistText(url(1), deadline).catch((err) => {
    console.error("Legend fetch failed:", err.message);
    return "";
  });

  const legend = html ? parseLegend(html) : previous?.legend ?? [];
  const name = parseHeaderName(html) || previous?.name || (await directoryName(kind, id));

  let records = csv.trim() ? parse(csv, { columns: true, skip_empty_lines: true, relax_quotes: true }) : [];

  if (kind === "group" && name) {
    const own = records.filter((record) => {
      const { groups } = parseTopic(record["Тема"] || "");
      return groups.length === 0 || groups.includes(name);
    });
    if (own.length > 0 || records.length === 0) records = own;
  }

  return { name, lessons: buildLessons(records, { kind, id, name, legend }), legend };
}

const parseWireDate = (text) => {
  const [day, month, year] = text.split(".").map(Number);
  return new Date(year, month - 1, day);
};
const pad = (n) => String(n).padStart(2, "0");
const formatWireDate = (date) => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
const dateKey = (text) => text.split(".").reverse().join("");

function semesterOf(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month >= 8) return { id: `${year}-1`, start: new Date(year, 8, 1), end: new Date(year + 1, 0, 31) };
  if (month === 0) return { id: `${year - 1}-1`, start: new Date(year - 1, 8, 1), end: new Date(year, 0, 31) };
  return { id: `${year}-2`, start: new Date(year, 1, 1), end: new Date(year, 7, 31) };
}

function semestersBetween(first, last) {
  const semesters = [semesterOf(first)];
  while (semesters.at(-1).end < last && semesters.length <= MAX_SEMESTERS) {
    const end = semesters.at(-1).end;
    semesters.push(semesterOf(new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1)));
  }
  return semesters;
}

function semesterSnapshot(kind, id, semester, freshFor = SCHEDULE_TTL) {
  return snapshot(`schedule:${kind}:${id}:${semester.id}`, freshFor, (deadline, previous) =>
    fetchSchedule(kind, id, formatWireDate(semester.start), formatWireDate(semester.end), deadline, previous),
  );
}

async function getSchedule(kind, id, firstDate, lastDate) {
  const semesters = semestersBetween(parseWireDate(firstDate), parseWireDate(lastDate));
  if (semesters.length > MAX_SEMESTERS) {
    const error = new Error("Range is too long");
    error.status = 400;
    throw error;
  }

  const entries = [];
  for (const semester of semesters) entries.push(await semesterSnapshot(kind, id, semester));

  const from = dateKey(firstDate);
  const to = dateKey(lastDate);
  const lessons = entries
    .flatMap((entry) => entry.value.lessons)
    .filter((lesson) => dateKey(lesson.date) >= from && dateKey(lesson.date) <= to);

  const subjects = new Set(lessons.map((lesson) => lesson.subject));
  const legend = new Map();
  for (const entry of entries) {
    for (const item of entry.value.legend) {
      if (subjects.has(item.shortName) && !legend.has(item.shortName)) legend.set(item.shortName, item);
    }
  }

  return {
    kind,
    id: Number(id),
    name: entries.map((entry) => entry.value.name).find(Boolean) ?? "",
    lessons,
    legend: [...legend.values()],
    stale: entries.some((entry) => entry.stale),
    updatedAt: Math.min(...entries.map((entry) => entry.fetchedAt)),
  };
}

app.get("/api/schedule", async (req, res) => {
  const { firstDate, lastDate } = req.query;
  const kind = req.query.teacherId ? "teacher" : "group";
  const id = String(req.query.teacherId || req.query.groupId || "");

  if (!ID_RE.test(id) || !DATE_RE.test(firstDate || "") || !DATE_RE.test(lastDate || "")) {
    return res.status(400).json({ ok: false, error: "Missing or invalid query parameters" });
  }
  if (dateKey(firstDate) > dateKey(lastDate)) {
    return res.status(400).json({ ok: false, error: "firstDate is after lastDate" });
  }

  try {
    res.json({ ok: true, ...(await getSchedule(kind, id, firstDate, lastDate)) });
  } catch (err) {
    if (err.status === 400) return res.status(400).json({ ok: false, error: "Обрано занадто довгий період" });
    console.error("Schedule error:", err.message);
    res.status(502).json({ ok: false, error: "CIST не відповідає, а збереженої копії цього розкладу ще немає" });
  }
});

app.get("/api/groups", async (_req, res) => {
  try {
    const groups = await loadGroups();
    res.set("Cache-Control", "public, max-age=3600");
    res.json({ ok: true, groups });
  } catch (err) {
    console.error("Groups error:", err.message);
    res.status(502).json({ ok: false, error: "Не вдалося отримати список груп" });
  }
});

app.get("/api/teachers", async (_req, res) => {
  try {
    const teachers = await loadTeachers();
    res.set("Cache-Control", "public, max-age=3600");
    res.json({ ok: true, teachers });
  } catch (err) {
    console.error("Teachers error:", err.message);
    res.status(502).json({ ok: false, error: "Не вдалося отримати список викладачів" });
  }
});

app.get("/api/group/:id", async (req, res) => {
  try {
    const group = (await loadGroups()).find((item) => item.id === Number(req.params.id));
    if (!group) return res.status(404).json({ ok: false, error: "Group not found" });
    res.json({ ok: true, id: req.params.id, name: group.name });
  } catch (err) {
    console.error("Group error:", err.message);
    res.status(502).json({ ok: false, error: err.message });
  }
});

app.get("/api/cron/refresh", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false, error: "Unauthorized" });
  }

  const report = async (label, task) => {
    try {
      const entry = await task();
      return { target: label, ok: true, stale: entry.stale, fetchedAt: entry.fetchedAt };
    } catch (err) {
      return { target: label, ok: false, error: err.message };
    }
  };

  const semester = semesterOf(new Date());
  const results = [];
  for (const id of WARM_GROUP_IDS) {
    results.push(await report(`group:${id}:${semester.id}`, () => semesterSnapshot("group", id, semester, WARM_MIN_AGE)));
  }
  results.push(await report("groups", () => snapshot("groups", WARM_MIN_AGE, fetchGroups)));
  results.push(await report("teachers", () => snapshot("teachers", WARM_MIN_AGE, fetchTeachers)));

  res.json({ ok: results.every((result) => result.ok), store: storeEnabled, results });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, store: storeEnabled, cistCoolingDown: Date.now() < cistDownUntil });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
  });
}

export default app;
