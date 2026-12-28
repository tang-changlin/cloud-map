/* 单独重试县区刷新：更长退避、更慢节奏，避免 429 */
const fs = require("fs");
const path = require("path");
const DIR = __dirname;
const COUNTIES_FILE = path.join(DIR, "counties_data.json");
const INDEX_FILE = path.join(DIR, "counties_index.json");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const round1 = v => Math.round(v * 10) / 10;
function bjDate(offsetDays = 0) {
  return new Date(Date.now() + 8 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);
}
async function fetchJSON(url, tries = 8) {
  for (let a = 0; a < tries; a++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 90000);
      const r = await fetch(url, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) {
      console.log("  retry", a, String(e).slice(0, 80));
      await sleep(8000 + a * 4000);
    }
  }
  throw new Error("fetch failed: " + url.slice(0, 100));
}
function dayMeans(arr) {
  const out = [];
  for (let d = 0; d * 24 < arr.length; d++) {
    const s = arr.slice(d * 24, d * 24 + 24).filter(v => v != null);
    out.push(s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null);
  }
  return out;
}
(async () => {
  const start = bjDate(0), end = bjDate(10);
  console.log("counties retry start, window", start, "~", end);
  const cidx = JSON.parse(fs.readFileSync(INDEX_FILE, "utf8"));
  const counties = cidx.map(c => ({ adcode: c.adcode, name: c.name, city: c.city, prov: c.prov, lon: c.lon, lat: c.lat }));
  const KB = 50;
  for (let i = 0; i < counties.length; i += KB) {
    const batch = counties.slice(i, i + KB);
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + batch.map(c => c.lat).join(",") +
      "&longitude=" + batch.map(c => c.lon).join(",") +
      "&daily=cloud_cover_mean,weather_code,precipitation_sum,temperature_2m_max,temperature_2m_min" +
      "&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high&timezone=Asia%2FShanghai" +
      "&start_date=" + start + "&end_date=" + end;
    let res = await fetchJSON(url);
    if (!Array.isArray(res)) res = [res];
    res.forEach((r, j) => {
      if (!r || !r.daily || !batch[j]) return;
      batch[j].cloud = r.daily.cloud_cover_mean.map(v => Math.round(v));
      batch[j].wcode = r.daily.weather_code;
      batch[j].precip = r.daily.precipitation_sum.map(round1);
      batch[j].tmn = r.daily.temperature_2m_min.map(round1);
      batch[j].tmx = r.daily.temperature_2m_max.map(round1);
      batch[j].cl = dayMeans(r.hourly.cloud_cover_low);
      batch[j].cm = dayMeans(r.hourly.cloud_cover_mid);
      batch[j].ch = dayMeans(r.hourly.cloud_cover_high);
    });
    console.log("  counties " + Math.min(i + KB, counties.length) + "/" + counties.length);
    await sleep(1500);
  }
  fs.writeFileSync(COUNTIES_FILE + ".tmp", JSON.stringify({ features: counties }));
  fs.renameSync(COUNTIES_FILE + ".tmp", COUNTIES_FILE);
  console.log("counties retry done");
})().catch(e => { console.error("FAILED:", String(e).slice(0, 200)); process.exit(1); });
