const fs = require("fs");
const {execSync} = require("child_process");

const B64 = [
  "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"
].join("");

async function get(base, name) {
  for(let a=0;a<4;a++) {
    try {
      const r = await fetch(`${base}/${name}?bootstrap=${Date.now()}`, {cache:"no-cache"});
      if(!r.ok) throw new Error(`${name} HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch(e) {
      if(a===3) throw e;
      await new Promise(r=>setTimeout(r,2000*(a+1)));
    }
  }
}

(async()=>{
  const base = "https://tang-windy.ok.kimi.link";
  fs.writeFileSync("/tmp/bootstrap-scripts.tar.gz", Buffer.from(B64, "base64"));
  execSync("tar -xzf /tmp/bootstrap-scripts.tar.gz -C .", {stdio:"inherit"});

  for(const name of ["china.json","cities_geo.json","counties.json","counties_data.json","counties_index.json","data.json","spots.json","terrain-index.js","earcut.min.js","cloud-grid.json"]) {
    const b = await get(base, name);
    fs.writeFileSync(name, b);
    console.log("downloaded", name, b.length);
  }
  const gz = await get(base, "cloud-grid.bin.gz");
  fs.writeFileSync("cloud-grid.b64", gz.toString("base64"));
  console.log("cloud-grid.b64 written", gz.length);

  let html = (await get(base, "index.html")).toString("utf8");
  const start = html.indexOf('    let buf;\n    if("DecompressionStream" in window){');
  const end = html.indexOf('    particleData = new Uint8Array(buf);', start);
  if(start < 0 || end < 0) throw new Error("无法定位云场代码段");
  const replacement = `    let buf;
    if("DecompressionStream" in window){
      const res = await fetch("cloud-grid.b64", {cache:"no-cache"});
      if(!res.ok) throw new Error("云量数据加载失败");
      const encoded = (await res.text()).trim();
      const binary = atob(encoded), bytes = new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++) bytes[i] = binary.charCodeAt(i);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      buf = await new Response(stream).arrayBuffer();
    } else {
      const res = await fetch("https://tang-windy.ok.kimi.link/cloud-grid.bin", {cache:"no-cache"});
      if(!res.ok) throw new Error("云量数据加载失败");
      buf = await res.arrayBuffer();
    }
`;
  html = html.slice(0,start) + replacement + html.slice(end);
  html = html.replace(/fetch\("((?:data|spots|counties_data)\.json\?v=[^"]+)"\)/g, 'fetch("$1",{cache:"no-cache"})');
  html = html.replace(/fetch\("(cloud-grid\.json\?v=[^"]+)"\)/g, 'fetch("$1",{cache:"no-cache"})');
  fs.writeFileSync("index.html", html);

  fs.writeFileSync(".gitignore", "node_modules/\ndist/\n*.log\n__pycache__/\n*.pyc\n.DS_Store\n.env\ncloud-grid.bin\ncloud-grid.bin.gz\n");
  fs.writeFileSync("package.json", JSON.stringify({name:"cloud-map",version:"1.0.0",private:true,scripts:{build:"node -e \"console.log('static site, no build step')\""}}, null, 2)+"\n");
  fs.writeFileSync(".nojekyll", "");

  const run = c => execSync(c, {stdio:"inherit"});
  run("git config user.name cloud-map-bot");
  run("git config user.email cloud-map-bot@users.noreply.github.com");
  run("git rm -q bootstrap_github.py");
  run("git add index.html package.json .gitignore .nojekyll fetch_data.js update_counties.js build_ifs_cloud.py 部署说明-GitHub.md china.json cities_geo.json counties.json counties_data.json counties_index.json data.json spots.json terrain-index.js earcut.min.js cloud-grid.json cloud-grid.b64");
  run("git commit -m '功能：迁移到完整 GitHub Pages 地图'");
  run("git pull --rebase origin main");
  run("git push origin main");
  console.log("bootstrap done");
})().catch(e=>{console.error(e);process.exit(1);});
