/* 数据抓取脚本（GitHub Actions 定时运行）
 * - 从 Open-Meteo 抓取「北京时间今天起未来 11 天」的数据
 * - 城市：逐日云量 / 天气 / 降水；景点：逐日 + 逐时
 * - 成功后原子写入 data.json / spots.json；失败时保留旧数据并以非零码退出
 */
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
const DATA_FILE = path.join(DIR, "data.json");
const SPOTS_FILE = path.join(DIR, "spots.json");

const sleep = ms => new Promise(r => setTimeout(r, ms));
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
      await sleep(8000 + a * 3000);
    }
  }
  throw new Error("fetch failed: " + url.slice(0, 100));
}
const round1 = v => Math.round(v * 10) / 10;
const round2 = v => Math.round(v * 100) / 100;
// 逐时数组 → 逐日均值（每 24 小时一段，忽略缺测）
function dayMeans(arr) {
  const out = [];
  for (let d = 0; d * 24 < arr.length; d++) {
    const s = arr.slice(d * 24, d * 24 + 24).filter(v => v != null);
    out.push(s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null);
  }
  return out;
}
/* 云顶高度估算：逐气压层云量 ≥20% 的最高层位势高度（单位 m，无云为 0）
 * 与 Windy 云顶高度（ECMWF）同思路：云顶 = 最上方有云的等压面高度 */
const PLEVELS = [1000, 950, 900, 850, 800, 750, 700, 650, 600, 550, 500, 450, 400, 350, 300, 250, 200, 150, 100];
const PL_VARS = PLEVELS.map(p => "cloud_cover_" + p + "hPa")
  .concat(PLEVELS.map(p => "geopotential_height_" + p + "hPa")).join(",");
const CC_THRESHOLD = 20;
function cloudTop(hourly) {
  const N = hourly.time.length;
  const out = new Array(N).fill(0);
  for (let t = 0; t < N; t++) {
    for (let i = PLEVELS.length - 1; i >= 0; i--) {
      const p = PLEVELS[i];
      const cc = hourly["cloud_cover_" + p + "hPa"][t];
      if (cc != null && cc >= CC_THRESHOLD) {
        out[t] = Math.round(hourly["geopotential_height_" + p + "hPa"][t]);
        break;
      }
    }
  }
  return out;
}

async function main() {
  const start = bjDate(0), end = bjDate(10);
  const oldData = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const oldSpots = JSON.parse(fs.readFileSync(SPOTS_FILE, "utf8"));

  // --- 城市：逐日云量 / 天气 / 降水 ---
  const cities = oldData.cities.map(c => ({ name: c.name, lon: c.lon, lat: c.lat, prov: c.prov }));
  const CB = 50;
  for (let i = 0; i < cities.length; i += CB) {
    const batch = cities.slice(i, i + CB);
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + batch.map(c => c.lat).join(",") +
      "&longitude=" + batch.map(c => c.lon).join(",") +
      "&daily=cloud_cover_mean,weather_code,precipitation_sum,temperature_2m_max,temperature_2m_min" +
      "&hourly=cloud_cover_low,cloud_cover_mid,cloud_cover_high&timezone=Asia%2FShanghai" +
      "&start_date=" + start + "&end_date=" + end;
    let res = await fetchJSON(url);
    if (!Array.isArray(res)) res = [res];
    res.forEach((r, j) => {
      batch[j].cloud = r.daily.cloud_cover_mean.map(v => Math.round(v));
      batch[j].wcode = r.daily.weather_code;
      batch[j].precip = r.daily.precipitation_sum.map(round1);
      batch[j].tmn = r.daily.temperature_2m_min.map(round1);
      batch[j].tmx = r.daily.temperature_2m_max.map(round1);
      // 分层云量（低 <2km / 中 2-6km / 高 >6km）逐日均值，由逐时数据汇总
      batch[j].cl = dayMeans(r.hourly.cloud_cover_low);
      batch[j].cm = dayMeans(r.hourly.cloud_cover_mid);
      batch[j].ch = dayMeans(r.hourly.cloud_cover_high);
    });
    console.log("  cities", Math.min(i + CB, cities.length) + "/" + cities.length);
    await sleep(600);
  }
  const dates = (await fetchJSON(
    "https://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=116.4&daily=cloud_cover_mean&timezone=Asia%2FShanghai&start_date=" + start + "&end_date=" + end
  )).daily.time;

  const dailyMean = dates.map((_, i) => round1(cities.reduce((a, c) => a + c.cloud[i], 0) / cities.length));
  const provinces = [];
  [...new Set(cities.map(c => c.prov))].forEach(p => {
    const ms = cities.filter(c => c.prov === p);
    provinces.push({ name: p, cloud: dates.map((_, i) => round1(ms.reduce((a, c) => a + c.cloud[i], 0) / ms.length)) });
  });
  const fetchedAt = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const newData = { dates, cities, dailyMean, provinces, fetchedAt, fetchedAtTs: Date.now() };
  fs.writeFileSync(DATA_FILE + ".tmp", JSON.stringify(newData));
  fs.renameSync(DATA_FILE + ".tmp", DATA_FILE);

  // --- 景点：逐日 + 逐时云量 / 天气 / 降水 ---
  const spots = oldSpots.map(s => ({ name: s.name, lon: s.lon, lat: s.lat }));
  const SB = 15;
  for (let i = 0; i < spots.length; i += SB) {
    const batch = spots.slice(i, i + SB);
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + batch.map(s => s.lat).join(",") +
      "&longitude=" + batch.map(s => s.lon).join(",") +
      "&daily=cloud_cover_mean,temperature_2m_max,temperature_2m_min&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,temperature_2m,weather_code,precipitation," +
      PL_VARS + "&timezone=Asia%2FShanghai" +
      "&start_date=" + start + "&end_date=" + end;
    let res = await fetchJSON(url);
    if (!Array.isArray(res)) res = [res];
    res.forEach((r, j) => {
      batch[j].daily = r.daily.cloud_cover_mean.map(v => Math.round(v));
      batch[j].tmn = r.daily.temperature_2m_min.map(round1);
      batch[j].tmx = r.daily.temperature_2m_max.map(round1);
      batch[j].hourly = r.hourly.cloud_cover;
      batch[j].hh = r.hourly.cloud_cover_high;
      batch[j].hm = r.hourly.cloud_cover_mid;
      batch[j].hl = r.hourly.cloud_cover_low;
      batch[j].ht = r.hourly.temperature_2m.map(round1);
      batch[j].ct = cloudTop(r.hourly);
      batch[j].wcode = r.hourly.weather_code;
      batch[j].precip = r.hourly.precipitation.map(round2);
      batch[j].dl = dayMeans(r.hourly.cloud_cover_low);
      batch[j].dm = dayMeans(r.hourly.cloud_cover_mid);
      batch[j].dh = dayMeans(r.hourly.cloud_cover_high);
    });
    console.log("  spots", Math.min(i + SB, spots.length) + "/" + spots.length);
    await sleep(600);
  }
  fs.writeFileSync(SPOTS_FILE + ".tmp", JSON.stringify(spots));
  fs.renameSync(SPOTS_FILE + ".tmp", SPOTS_FILE);

  console.log("done, window " + start + " ~ " + end + ", days " + dates.length + ", fetchedAt " + fetchedAt);
}

main().catch(e => {
  console.error("refresh failed, keep old data:", String(e).slice(0, 300));
  process.exit(1);
});
