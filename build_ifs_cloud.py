import concurrent.futures
import base64
import datetime as dt
import gzip
import json
import os
import time
from pathlib import Path

import numpy as np
import pygrib
import requests

def cycle_complete(date_str, cycle):
    base = f"{date_str}/{cycle}z/ifs/0p1/oper"
    stamp = f"{date_str}{cycle}0000"
    for hour in (0, 360):
        url = f"https://storage.googleapis.com/ecmwf-open-data/{base}/{stamp}-{hour}h-oper-fc-sfc.index"
        try:
            r = requests.get(url, timeout=30)
            if not r.ok:
                return False
            if not any(json.loads(line).get("param") == "tcc" for line in r.text.splitlines() if line.strip()):
                return False
        except Exception:
            return False
    return True

def latest_complete_cycle():
    if os.environ.get("IFS_DATE") and os.environ.get("IFS_CYCLE"):
        return os.environ["IFS_DATE"], os.environ["IFS_CYCLE"]
    now = dt.datetime.now(dt.timezone.utc)
    today = now.date()
    candidates = [
        (today, "00"),
        (today - dt.timedelta(days=1), "12"),
        (today - dt.timedelta(days=1), "00"),
    ]
    if now.hour >= 16:
        candidates.insert(0, (today, "12"))
    for day, cycle in candidates:
        d = day.strftime("%Y%m%d")
        print(f"Checking IFS cycle {d} {cycle}Z", flush=True)
        if cycle_complete(d, cycle):
            return d, cycle
    raise RuntimeError("No complete recent IFS cycle found")

DATE, CYCLE = latest_complete_cycle()
BASE = f"{DATE}/{CYCLE}z/ifs/0p1/oper"
STAMP = f"{DATE}{CYCLE}0000"
HOURS = list(range(0, 91, 3)) + list(range(93, 145, 3)) + list(range(150, 361, 6))
ROOTS = [
    "https://storage.googleapis.com/ecmwf-open-data",
    "https://ecmwf-forecasts.s3.amazonaws.com",
    "https://data.ecmwf.int/forecasts",
]
CACHE = Path(f"/tmp/ifs-cloud-cache/{DATE}{CYCLE}")
CACHE.mkdir(parents=True, exist_ok=True)
OUT = Path(__file__).resolve().parent
WEST, EAST, SOUTH, NORTH = 70.0, 140.0, 15.0, 56.0


def fetch(hour):
    target = CACHE / f"{hour}h-tcc.grib2"
    if target.exists() and target.stat().st_size > 1000:
        try:
            with pygrib.open(str(target)) as g:
                if len(g) == 1 and g[1].shortName == "tcc":
                    return hour, "cached"
        except Exception:
            pass
    name = f"{STAMP}-{hour}h-oper-fc-sfc"
    last_error = None
    for attempt in range(6):
        for root in ROOTS:
            try:
                index_url = f"{root}/{BASE}/{name}.index"
                r = requests.get(index_url, timeout=45)
                r.raise_for_status()
                rec = None
                for line in r.text.splitlines():
                    item = json.loads(line)
                    if item.get("param") == "tcc" and int(item.get("step", hour)) == hour:
                        rec = item
                        break
                if rec is None:
                    raise RuntimeError("TCC not in index")
                offset, length = int(rec["_offset"]), int(rec["_length"])
                data_url = f"{root}/{BASE}/{name}.grib2"
                r = requests.get(data_url, headers={"Range": f"bytes={offset}-{offset+length-1}"}, timeout=150)
                r.raise_for_status()
                data = r.content
                if r.status_code == 200 and len(data) >= offset + length:
                    data = data[offset:offset+length]
                if len(data) != length or not data.startswith(b"GRIB") or not data.endswith(b"7777"):
                    raise RuntimeError(f"Bad range: {len(data)} != {length}")
                tmp = target.with_suffix(".tmp")
                tmp.write_bytes(data)
                with pygrib.open(str(tmp)) as g:
                    m = g[1]
                    if m.shortName != "tcc":
                        raise RuntimeError("Wrong parameter")
                os.replace(tmp, target)
                return hour, root
            except Exception as e:
                last_error = e
        time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"hour {hour}: {last_error}")


def main():
    print(f"Downloading {len(HOURS)} native IFS frames", flush=True)
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(fetch, h): h for h in HOURS}
        for f in concurrent.futures.as_completed(futures):
            h, source = f.result()
            done += 1
            print(f"[{done:02d}/{len(HOURS)}] +{h}h {source}", flush=True)

    STEP = 0.25
    width = round((EAST - WEST) / STEP) + 1
    height = round((NORTH - SOUTH) / STEP) + 1
    target_lats = np.linspace(NORTH, SOUTH, height)
    target_lons = np.linspace(WEST, EAST, width)
    row_indices = np.rint((90 - target_lats) / 0.1).astype(int)
    col_indices = np.rint((target_lons + 180) / 0.1).astype(int)
    data = np.empty((len(HOURS), height, width), dtype=np.uint8)
    for k, hour in enumerate(HOURS):
        with pygrib.open(str(CACHE / f"{hour}h-tcc.grib2")) as g:
            m = g[1]
            if m.shortName != "tcc" or m.values.shape != (1801, 3600):
                raise RuntimeError(f"Unexpected grid at +{hour}h")
            values = m.values[row_indices][:, col_indices]
            data[k] = np.rint(np.clip(values, 0, 1) * 100).astype(np.uint8)
        print(f"decoded +{hour}h mean={data[k].mean():.2f}%", flush=True)

    raw = data.tobytes(order="C")
    (OUT / "cloud-grid.bin").write_bytes(raw)
    compressed = gzip.compress(raw, compresslevel=9, mtime=0)
    (OUT / "cloud-grid.bin.gz").write_bytes(compressed)
    # 仓库只跟踪文本 Base64；原始二进制不写进 Git 历史，避免仓库持续膨胀
    (OUT / "cloud-grid.b64").write_text(base64.b64encode(compressed).decode("ascii"))
    meta = {
        "model": "ECMWF IFS",
        "variable": "TCC",
        "cycle": f"{DATE} {CYCLE}Z",
        "startUtc": f"{DATE[:4]}-{DATE[4:6]}-{DATE[6:8]}T{CYCLE}:00:00Z",
        "grid": "regular_ll",
        "step": 0.25,
        "west": WEST,
        "east": EAST,
        "south": SOUTH,
        "north": NORTH,
        "width": width,
        "height": height,
        "frames": len(HOURS),
        "hours": HOURS,
        "nativeTimeSteps": True,
        "rawFile": "cloud-grid.bin",
        "gzipFile": "cloud-grid.bin.gz",
        "license": "CC-BY-4.0",
        "attribution": "ECMWF IFS open real-time forecasts",
    }
    (OUT / "cloud-grid.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2))
    print(json.dumps({"shape": list(data.shape), "rawBytes": len(raw), "gzipBytes": (OUT / "cloud-grid.bin.gz").stat().st_size}, indent=2), flush=True)


if __name__ == "__main__":
    main()
