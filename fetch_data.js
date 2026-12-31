/* 一次性提交温度列对齐修复，执行后恢复正常天气更新脚本。 */
const fs = require("fs");
const { execFileSync } = require("child_process");
const NORMAL_SCRIPT_URL = "https://api.github.com/repos/tang-changlin/cloud-map/contents/fetch_data.js?ref=6342d0b56c843e9f6eb39cc76f2a768945bd0e8e";
const run = (command, args) => execFileSync(command, args, { stdio: "inherit" });

function replaceOnce(html, before, after) {
  if (html.split(before).length !== 2) throw new Error("温度对齐补丁定位失败：" + before.slice(0, 80));
  return html.replace(before, after);
}

async function main() {
  let html = fs.readFileSync("index.html", "utf8");
  html = replaceOnce(html,
    "grid-template-columns:26px repeat(11,1fr)",
    "grid-template-columns:26px repeat(11,minmax(0,1fr))");
  html = replaceOnce(html,
    ".tstrip .tcell{ flex:1; text-align:center;",
    ".tstrip .tcell{ flex:1; min-width:0; text-align:center;");
  html = replaceOnce(html,
    "grid-template-columns:26px repeat(24,1fr)",
    "grid-template-columns:26px repeat(24,minmax(0,1fr))");
  html = replaceOnce(html,
    "#hourlyChart .wxband, #hourlyChart .pstrip, #hourlyChart .tstrip{ margin-left:29px; }",
    "#hourlyChart .wxband, #hourlyChart .pstrip{ margin-left:29px; }\n  #hourlyChart .tstrip{ margin-left:0; padding-left:27px; gap:1px; }");

  const response = await fetch(NORMAL_SCRIPT_URL, {
    headers: { "User-Agent": "cloud-map-temp-align", "Accept": "application/vnd.github+json" }
  });
  if (!response.ok) throw new Error("正常天气脚本下载失败：HTTP " + response.status);
  const payload = await response.json();
  const normalScript = Buffer.from(payload.content, "base64").toString("utf8");
  if (!normalScript.includes("async function main()") || !normalScript.includes("spots.json")) {
    throw new Error("正常天气脚本校验失败");
  }

  fs.writeFileSync("index.html", html);
  fs.writeFileSync("fetch_data.js", normalScript);
  if (process.env.DRY_RUN === "1") {
    console.log("DRY_RUN 完成：未执行 Git 操作");
    return;
  }

  run("git", ["config", "user.name", "cloud-map-bot"]);
  run("git", ["config", "user.email", "cloud-map-bot@users.noreply.github.com"]);
  run("git", ["add", "index.html", "fetch_data.js"]);
  run("git", ["commit", "-m", "修复：对齐逐时与逐日温度预报 [skip ci]"]);
  run("git", ["pull", "--rebase", "origin", "main"]);
  run("git", ["push", "origin", "main"]);
}

main().catch(error => { console.error(error); process.exit(1); });
