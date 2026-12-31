/* 一次性页面补丁：信息面板置顶，逐时详情与逐日样式统一。 */
const fs = require("fs");
const cp = require("child_process");
const pairs = [
  ["position:fixed; z-index:900; top:64px; right:16px;",
   "position:fixed; z-index:1200; top:64px; right:16px;"],
  ["position:fixed; z-index:1000; right:12px; bottom:calc(76px + env(safe-area-inset-bottom,0px));",
   "position:fixed; z-index:1300; right:12px; bottom:calc(76px + env(safe-area-inset-bottom,0px));"],
  [".distance-scale{ position:fixed; z-index:1001; right:0; bottom:0;",
   ".distance-scale{ position:fixed; z-index:1301; right:0; bottom:0;"],
  ["  #hourlyChart{ position:relative; }\n  .htip{\n    position:absolute; z-index:5; transform:translate(-50%,-100%);\n    background:#111; color:#fff; font-size:10.5px; line-height:1.4;\n    padding:4px 7px; border-radius:4px; max-width:270px; white-space:normal; pointer-events:none;\n    font-feature-settings:\"tnum\";\n  }\n  .htip::after{\n    content:\"\"; position:absolute; top:100%; left:50%; transform:translateX(-50%);\n    border:4px solid transparent; border-top-color:#111;\n  }\n",
   "  #hourlyChart{ position:relative; }\n"],
  ["    <div class=\"sec-title\" style=\"border-top:none;padding-top:8px;margin-top:4px\" id=\"spotDayLabel\">逐小时云量</div>\n    <div id=\"hourlyChart\"></div>\n",
   "    <div class=\"sec-title\" style=\"border-top:none;padding-top:8px;margin-top:4px\" id=\"spotDayLabel\">逐小时云量</div>\n    <div class=\"readout\" id=\"spotHourReadout\" aria-live=\"polite\">悬停或点击柱状图查看数值</div>\n    <div id=\"hourlyChart\"></div>\n"],
  ["  // 悬浮信息窗：悬停跟随，点击钉住（悬停与点击为同一窗口）\n  let pinnedH = -1;\n  const tip = document.createElement(\"div\");\n  tip.className = \"htip\";\n  tip.style.display = \"none\";\n  const showTip = h => {\n    tip.textContent = `${h}时 · ${wtext(ws[h])} · 综合 ${hs[h]}%` +\n      (hhA[h] != null ? ` · 高 ${hhA[h]}% · 中 ${hmA[h]}% · 低 ${hlA[h]}%` : \"\") +\n      (ct[h] != null && ct[h] > 0 ? ` · 云顶 ${(ct[h]/1000).toFixed(1)}km` : \"\") +\n      ` · 降水 ${pr[h]}mm` + (tp[h] != null ? ` · 气温 ${tp[h]}°` : \"\");\n    tip.style.left = Math.max(12, Math.min(88, (h+0.5)/24*100)) + \"%\";\n    tip.style.top = \"-4px\";\n    tip.style.display = \"block\";\n  };\n  const hideTip = ()=>{ if(pinnedH < 0) tip.style.display = \"none\"; };\n  const grid = document.createElement(\"div\");\n  grid.className = \"hgrid\";\n  const bindCell = (cell, h)=>{\n    cell.addEventListener(\"mouseenter\", ()=> showTip(h));\n    cell.addEventListener(\"mouseleave\", hideTip);\n    cell.addEventListener(\"click\", ()=>{\n      pinnedH = (pinnedH === h) ? -1 : h;\n      if(pinnedH >= 0) showTip(h); else tip.style.display = \"none\";\n      if(mapMode === \"particle\"){\n        stopPlay();\n        syncSpotTimeline(day,h);\n      }\n    });\n  };\n",
   "  // 逐时详情：与逐日共用 readout 浅色信息栏；悬停更新，点击保留所选小时\n  let pinnedH = -1;\n  const hourReadout = document.getElementById(\"spotHourReadout\");\n  const resetHourDetail = ()=>{ hourReadout.textContent = \"悬停或点击柱状图查看数值\"; };\n  const showHourDetail = h => {\n    hourReadout.textContent = `${md} ${h}时 · ${wtext(ws[h])} · 综合 ${hs[h]}%` +\n      (hhA[h] != null ? ` · 高 ${hhA[h]}% · 中 ${hmA[h]}% · 低 ${hlA[h]}%` : \"\") +\n      (ct[h] != null && ct[h] > 0 ? ` · 云顶 ${(ct[h]/1000).toFixed(1)}km` : \"\") +\n      ` · 降水 ${pr[h]}mm` + (tp[h] != null ? ` · 气温 ${tp[h]}°` : \"\");\n  };\n  resetHourDetail();\n  const grid = document.createElement(\"div\");\n  grid.className = \"hgrid\";\n  const bindCell = (cell, h)=>{\n    cell.addEventListener(\"mouseenter\", ()=> showHourDetail(h));\n    cell.addEventListener(\"mouseleave\", ()=>{\n      if(pinnedH >= 0) showHourDetail(pinnedH); else resetHourDetail();\n    });\n    cell.addEventListener(\"click\", ()=>{\n      pinnedH = (pinnedH === h) ? -1 : h;\n      if(pinnedH >= 0) showHourDetail(pinnedH); else resetHourDetail();\n      if(mapMode === \"particle\"){\n        stopPlay();\n        syncSpotTimeline(day,h);\n      }\n    });\n  };\n"],
  ["  chart.appendChild(tip);\n  chart.appendChild(grid);",
   "  chart.appendChild(grid);"],
];
let html = fs.readFileSync("index.html", "utf8");
for (const [oldText, newText] of pairs) {
  const parts = html.split(oldText);
  if (parts.length !== 2) throw new Error("补丁锚点数量异常：" + (parts.length - 1));
  html = parts.join(newText);
}
if (html.includes("htip") || html.includes("chart.appendChild(tip)")) throw new Error("旧黑色悬浮提示残留");
for (const required of ["spotHourReadout", "showHourDetail", "z-index:1200", "z-index:1300", "z-index:1301"]) {
  if (!html.includes(required)) throw new Error("新功能校验失败：" + required);
}
fs.writeFileSync("index.html", html);
const run = args => cp.execFileSync("git", args, {stdio:"inherit"});
run(["config", "user.name", "github-actions[bot]"]);
run(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
run(["add", "index.html"]);
run(["commit", "-m", "优化：置顶信息面板并统一逐时详情样式"]);
run(["pull", "--rebase", "origin", "main"]);
run(["push", "origin", "main"]);
console.log("信息面板与逐时详情样式已独立提交");
