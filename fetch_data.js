/* 一次性 GitHub Pages 清理：执行后自动恢复正常天气更新脚本。 */
const fs = require("fs");
const { execFileSync } = require("child_process");

const NORMAL_SCRIPT_URL = "https://api.github.com/repos/tang-changlin/cloud-map/contents/fetch_data.js?ref=a1b4ee4210dc8dd5ff9190a97556f944aa9dd06b";
const run = (command, args) => execFileSync(command, args, { stdio: "inherit" });

function cleanIndex(source) {
  let html = source;
  html = html.replace(/<script src="https:\/\/www\.kimi\.com\/sdk-seed\.js"[^>]*><\/script>/, "");
  html = html.replace(/<a href="\/cdn-cgi\/l\/email-protection"[^>]*>\[email&#160;protected\]<\/a>/, "todd2jie@163.com");
  html = html.replace(/<script data-cfasync="false" src="\/cdn-cgi\/scripts\/5c5dd728\/cloudflare-static\/email-decode\.min\.js"><\/script>/, "");
  if (html.includes("cdn-cgi") || html.includes("sdk-seed.js") || html.includes("__cf_email__")) {
    throw new Error("旧站注入代码未完全清理，停止提交");
  }
  return html;
}

async function main() {
  const response = await fetch(NORMAL_SCRIPT_URL, {
    headers: { "User-Agent": "cloud-map-cleanup", "Accept": "application/vnd.github+json" }
  });
  if (!response.ok) throw new Error("正常天气脚本下载失败：HTTP " + response.status);
  const payload = await response.json();
  const normalScript = Buffer.from(payload.content, "base64").toString("utf8");
  if (!normalScript.includes("async function main()") || !normalScript.includes("spots.json")) {
    throw new Error("正常天气脚本校验失败，停止提交");
  }

  const index = fs.readFileSync("index.html", "utf8");
  fs.writeFileSync("index.html", cleanIndex(index));
  fs.writeFileSync("fetch_data.js", normalScript);

  if (process.env.DRY_RUN === "1") {
    console.log("DRY_RUN 完成：未执行 Git 操作");
    return;
  }

  run("git", ["config", "user.name", "cloud-map-bot"]);
  run("git", ["config", "user.email", "cloud-map-bot@users.noreply.github.com"]);
  run("git", ["add", "index.html", "fetch_data.js"]);
  const changed = execFileSync("git", ["diff", "--cached", "--name-only"], { encoding: "utf8" }).trim();
  if (changed) run("git", ["commit", "-m", "修复：移除旧站邮箱保护和统计脚本"]);
  run("git", ["pull", "--rebase", "origin", "main"]);
  run("git", ["push", "origin", "main"]);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
