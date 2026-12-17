import csv, io, json, zipfile, urllib.request, argparse
from pathlib import Path
def extract(blob, code="8030"):
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        def rows(name):
            if z.getinfo(name).file_size > 150_000_000: raise ValueError("GTFS member too large")
            with z.open(name) as f:
                yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))
        stops=[s for s in rows("stops.txt") if s.get("stop_code")==code or s.get("stop_id")==code]
        if not stops: raise ValueError("Haltestelle fehlt")
        ids={s["stop_id"] for s in stops}
        times=[s for s in rows("stop_times.txt") if s["stop_id"] in ids]
        trips=[t for t in rows("trips.txt") if t["trip_id"] in {s["trip_id"] for s in times}]
        route_ids={t["route_id"] for t in trips}
        routes=[r for r in rows("routes.txt") if r["route_id"] in route_ids]
        if not times or not trips or not routes: raise ValueError("Fahrplandaten fehlen")
        return {"stops":stops,"stop_times":times,"trips":trips,"routes":routes}
if __name__=="__main__":
    cfg=json.loads(Path(__file__).with_name("titsa-source.json").read_text())
    with urllib.request.urlopen(cfg["url"],timeout=45) as r:
        blob=r.read(30_000_001)
    if len(blob)>30_000_000: raise ValueError("GTFS archive too large")
    result=extract(blob,cfg["priorityStopCode"])
    parser=argparse.ArgumentParser()
    parser.add_argument("--output", type=Path)
    args=parser.parse_args()
    if args.output:
        tmp=args.output.with_suffix(".tmp")
        tmp.write_text(json.dumps(result,ensure_ascii=False,sort_keys=True),encoding="utf-8")
        tmp.replace(args.output)
    print(json.dumps({k:len(v) for k,v in result.items()}))
