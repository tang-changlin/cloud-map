/* 一次性页面补丁：云场配色与透明度、卫星图地点标签及搜索层级。 */
const fs = require("fs");
const zlib = require("zlib");
const cp = require("child_process");
const expectedIndexSha = "bcde1afb657dd72e49ae7937ec141247851bff43";
const actualIndexSha = cp.execFileSync("git", ["rev-parse", "HEAD:index.html"], {encoding:"utf8"}).trim();
if (actualIndexSha !== expectedIndexSha) throw new Error("index.html 已有其他更新，停止覆盖：" + actualIndexSha);
const patch = zlib.gunzipSync(Buffer.from(
  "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", "base64")).toString("utf8");
const patchFile = "/tmp/cloud-map-page.patch";
fs.writeFileSync(patchFile, patch);
const run = args => cp.execFileSync("git", args, {stdio:"inherit"});
run(["apply", "--check", patchFile]);
run(["apply", patchFile]);
fs.unlinkSync(patchFile);
const html = fs.readFileSync("index.html", "utf8");
for (const required of ["const CLOUD_MAX_ALPHA = 0.45;", "[0.8,[247,145,35]]", "float alpha = .45*pow(cloud,.78)", "function addSpotTextLabel(s)", "function syncSelectedSpotLabel()", "position:fixed; z-index:1400; top:12px; right:14px;", "fetch(\"cloud-grid.b64\", {cache:\"no-cache\"})"]) {
  if (!html.includes(required)) throw new Error("发布内容校验失败：" + required);
}
run(["config", "user.name", "github-actions[bot]"]);
run(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"]);
run(["add", "index.html"]);
run(["commit", "-m", "优化：云场配色透明度与卫星地点标签"]);
run(["pull", "--rebase", "origin", "main"]);
run(["push", "origin", "main"]);
console.log("云场与卫星地点标签修改已独立提交");
process.exit(0);
