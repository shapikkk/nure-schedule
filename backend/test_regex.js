import https from "https";
import iconv from "iconv-lite";

const httpsAgent = new https.Agent({ rejectUnauthorized: false });
const apiUrl = `https://cist2.nure.ua/ias/app/tt/WEB_IAS_TT_GNR_RASP.GEN_GROUP_POTOK_RASP?ATypeDoc=1&Aid_group=11881850&Aid_potok=0&ADateStart=23.03.2026&ADateEnd=30.03.2026&AMultiWorkSheet=0`;

async function run() {
  const response = await fetch(apiUrl, {
    agent: httpsAgent,
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  const buffer = await response.arrayBuffer();
  const htmlText = iconv.decode(Buffer.from(buffer), "win1251");
  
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
  
  console.log(legend);
}
run();
