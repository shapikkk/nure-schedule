import https from "https";
import iconv from "iconv-lite";

const httpsAgent = new https.Agent({ rejectUnauthorized: false });
const apiUrl = `https://cist2.nure.ua/ias/app/tt/WEB_IAS_TT_GNR_RASP.GEN_GROUP_POTOK_RASP?ATypeDoc=3&Aid_group=11881850&Aid_potok=0&ADateStart=23.03.2026&ADateEnd=30.03.2026&AMultiWorkSheet=0`;

async function run() {
  const response = await fetch(apiUrl, {
    agent: httpsAgent,
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
  });
  const buffer = await response.arrayBuffer();
  const decodedText = iconv.decode(Buffer.from(buffer), "win1251");
  const lines = decodedText.split('\n');
  console.log("NON-STANDARD CSV LINES:");
  const nonStandard = lines.filter(l => !l.startsWith('"') && l.trim().length > 0);
  console.log(nonStandard.join('\n'));
  
  const lastLines = lines.slice(-5);
  console.log("VERY LAST LINES:", lastLines);
}
run();
