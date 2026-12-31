/* 一次性页面补丁：仅提交 14 级缩放、紧凑数字和实际距离标尺。 */
const fs = require("fs");
const cp = require("child_process");
const pairs = [
  ["  /* ---------- 右下缩放级别显示条 ---------- */\n  .zoom-level{\n    position:fixed; z-index:850; right:12px; bottom:calc(38px + env(safe-area-inset-bottom,0px));\n    width:132px; padding:7px 9px 6px; pointer-events:none;\n    background:rgba(255,255,255,.92); backdrop-filter:blur(6px);\n    border:1px solid var(--line); border-radius:6px; box-shadow:0 1px 4px rgba(0,0,0,.08);\n  }\n  .zoom-level-head{ display:flex; align-items:baseline; justify-content:space-between; gap:8px; }\n  .zoom-level-label{ font-size:10px; color:var(--ink-2); white-space:nowrap; }\n  .zoom-level-value{ font-size:12px; line-height:1; font-weight:700; color:var(--ink); }\n  .zoom-level-track{ height:4px; margin-top:6px; overflow:hidden; border-radius:3px; background:#e3e5df; }\n  .zoom-level-fill{ height:100%; width:0; border-radius:3px; background:var(--ink); transition:width .12s ease-out; }\n  .zoom-level-range{ display:flex; justify-content:space-between; margin-top:3px; font-size:9px; line-height:1; color:var(--ink-3); }",
   "  /* ---------- 右下缩放级别与实际距离标尺 ---------- */\n  .zoom-level{\n    position:fixed; z-index:1000; right:12px; bottom:calc(76px + env(safe-area-inset-bottom,0px));\n    min-width:30px; padding:4px 6px; text-align:center; line-height:1; pointer-events:none;\n    background:#fff; border:1px solid var(--line); border-radius:4px; box-shadow:0 1px 4px rgba(0,0,0,.08);\n  }\n  .zoom-level-value{ display:block; font-size:12px; line-height:1; font-weight:700; color:var(--ink); font-feature-settings:\"tnum\"; }\n  .distance-scale{ position:fixed; z-index:1001; right:0; bottom:0; margin-bottom:calc(42px + env(safe-area-inset-bottom,0px)) !important; margin-right:12px !important; }\n  .distance-scale .leaflet-control-scale-line{\n    padding:2px 4px 1px; background:rgba(255,255,255,.90); border-color:rgba(17,17,17,.65);\n    font-size:9px; line-height:1.25; color:var(--ink); font-feature-settings:\"tnum\";\n  }"],
  ["<div class=\"zoom-level\" id=\"zoomLevel\" role=\"meter\" aria-label=\"地图缩放级别\" aria-valuemin=\"3\" aria-valuemax=\"11\" aria-valuenow=\"4.2\">\n  <div class=\"zoom-level-head\"><span class=\"zoom-level-label\">缩放级别</span><span class=\"zoom-level-value\" id=\"zoomLevelValue\">4.2</span></div>\n  <div class=\"zoom-level-track\"><div class=\"zoom-level-fill\" id=\"zoomLevelFill\"></div></div>\n  <div class=\"zoom-level-range\"><span id=\"zoomLevelMin\">3</span><span id=\"zoomLevelMax\">11</span></div>\n</div>",
   "<div class=\"zoom-level\" id=\"zoomLevel\" role=\"meter\" aria-label=\"地图缩放级别\" aria-valuemin=\"3\" aria-valuemax=\"14\" aria-valuenow=\"4.2\">\n  <span class=\"zoom-level-value\" id=\"zoomLevelValue\">4.2</span>\n</div>"],
  ["const map = L.map(\"map\", {\n  center:[34.5, 106], zoom:4.2, minZoom:3, maxZoom:11,\n  zoomControl:false, attributionControl:false, zoomSnap:0.2\n});\nL.control.zoom({position:\"bottomleft\"}).addTo(map);\nfunction updateZoomLevel(){\n  const z = map.getZoom(), min = map.getMinZoom(), max = map.getMaxZoom();\n  const pct = max > min ? Math.max(0,Math.min(100,(z-min)/(max-min)*100)) : 100;\n  document.getElementById(\"zoomLevelValue\").textContent = z.toFixed(1);\n  document.getElementById(\"zoomLevelFill\").style.width = pct + \"%\";\n  document.getElementById(\"zoomLevelMin\").textContent = min;\n  document.getElementById(\"zoomLevelMax\").textContent = max;",
   "const map = L.map(\"map\", {\n  center:[34.5, 106], zoom:4.2, minZoom:3, maxZoom:14,\n  zoomControl:false, attributionControl:false, zoomSnap:0.2\n});\nL.control.zoom({position:\"bottomleft\"}).addTo(map);\nconst distanceScale = L.control.scale({\n  position:\"bottomright\", metric:true, imperial:false, maxWidth:80, updateWhenIdle:false\n}).addTo(map);\ndistanceScale.getContainer().classList.add(\"distance-scale\");\ndocument.body.appendChild(distanceScale.getContainer());\nfunction updateZoomLevel(){\n  const z = map.getZoom(), min = map.getMinZoom(), max = map.getMaxZoom();\n  document.getElementById(\"zoomLevelValue\").textContent = z.toFixed(1);"],
  ["    minZoom:3,\n    maxZoom:11,\n    maxNativeZoom:11,",
   "    minZoom:3,\n    maxZoom:14,\n    maxNativeZoom:11,"],
  ["pane:\"satellitePane\", className:\"satellite-tile\", minZoom:3, maxZoom:11, noWrap:true,",
   "pane:\"satellitePane\", className:\"satellite-tile\", minZoom:3, maxZoom:14, maxNativeZoom:11, noWrap:true,"],
];
let html = fs.readFileSync("index.html", "utf8");
for (const [oldText, newText] of pairs) {
  const parts = html.split(oldText);
  if (parts.length !== 2) throw new Error("补丁锚点数量异常：" + (parts.length - 1));
  html = parts.join(newText);
}
for (const removed of ["zoomLevelFill", "zoomLevelMin", "zoomLevelMax", "zoom-level-track"]) {
  if (html.includes(removed)) throw new Error("旧缩放控件残留：" + removed);
}
for (const required of ["maxZoom:14", "maxNativeZoom:11", "L.control.scale", "distance-scale"]) {
  if (!html.includes(required)) throw new Error("新功能校验失败：" + required);
}
fs.writeFileSync("index.html", html);
const run = args => cp.execFileSync("git", args, {stdio:"inherit"});
run(["config", "user.name", "github-actions[bot]"]);
run(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
run(["add", "index.html"]);
run(["commit", "-m", "功能：支持14级缩放并添加距离标尺"]);
run(["pull", "--rebase", "origin", "main"]);
run(["push", "origin", "main"]);
console.log("14 级缩放功能已独立提交");
