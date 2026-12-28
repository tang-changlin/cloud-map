import base64
import io
import json
import tarfile
from pathlib import Path
import re
import time
import requests

ROOT = Path(__file__).resolve().parent
BUNDLE = (
    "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"
)
with tarfile.open(fileobj=io.BytesIO(base64.b64decode(BUNDLE)), mode="r:gz") as tf:
    tf.extractall(ROOT, filter="data")
BASE = "https://tang-windy.ok.kimi.link"
s = requests.Session()
s.headers.update({"Cache-Control": "no-cache", "User-Agent": "cloud-map-github-bootstrap"})

def get(path):
    r = s.get(f"{BASE}/{path}", params={"bootstrap": str(time.time())}, timeout=180)
    r.raise_for_status()
    return r.content

for name in [
    "china.json", "cities_geo.json", "counties.json", "counties_data.json",
    "counties_index.json", "data.json", "spots.json", "terrain-index.js",
    "earcut.min.js", "cloud-grid.json"
]:
    data = get(name)
    (ROOT / name).write_bytes(data)
    print("downloaded", name, len(data), flush=True)

gz = get("cloud-grid.bin.gz")
(ROOT / "cloud-grid.b64").write_text(base64.b64encode(gz).decode("ascii"))
print("cloud-grid.b64", len(gz), flush=True)

html = get("index.html").decode("utf-8")
start = html.index('    let buf;\n    if("DecompressionStream" in window){')
end = html.index('    particleData = new Uint8Array(buf);', start)
replacement = '''    let buf;
    if("DecompressionStream" in window){
      // GitHub 仓库以文本形式保存 gzip Base64，按需读取和解码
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
'''
html = html[:start] + replacement + html[end:]
html = re.sub(r'fetch\("((?:data|spots|counties_data)\.json\?v=[^"]+)"\)', r'fetch("\1",{cache:"no-cache"})', html)
html = re.sub(r'fetch\("(cloud-grid\.json\?v=[^"]+)"\)', r'fetch("\1",{cache:"no-cache"})', html)
(ROOT / "index.html").write_text(html, encoding="utf-8")

(ROOT / ".gitignore").write_text(
    "node_modules/\ndist/\n*.log\n__pycache__/\n*.pyc\n.DS_Store\n.env\ncloud-grid.bin\ncloud-grid.bin.gz\n",
    encoding="utf-8"
)
(ROOT / "package.json").write_text(json.dumps({
    "name": "cloud-map", "version": "1.0.0", "private": True,
    "scripts": {"build": "node -e \"console.log('static site, no build step')\""}
}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
(ROOT / ".nojekyll").write_text("")

print("bootstrap preparation complete")
