import 'dotenv/config';
import fetch from 'node-fetch';
import https from 'https';

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

async function test() {
  try {
    const response = await fetch("https://cist2.nure.ua/ias/app/tt/P_API_GROUP_JSON", { agent: httpsAgent });
    const data = await response.json();
    let foundName = "Unknown";
    const faculties = data.university?.faculties || [];
    for (const f of faculties) {
      for (const d of (f.directions || [])) {
        if (d.groups) {
          const g = d.groups.find(x => x.id == process.env.GROUP_ID);
          if (g) foundName = g.name;
        }
        if (d.specialities) {
          for (const s of d.specialities) {
            if (s.groups) {
              const g = s.groups.find(x => x.id == process.env.GROUP_ID);
              if (g) foundName = g.name;
            }
          }
        }
      }
    }
    console.log("Found Name:", foundName);
  } catch (e) {
    console.error(e);
  }
}
test();
