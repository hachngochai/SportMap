"""Pinned, offline-replayable catalog adapter; never connects to any database.

python scripts/prepare-vietnam-regions.py --archive .local/qa/ux-v3/source/regions.zip
Then import the resulting NDJSON with apps/web/scripts/import-search-regions.mjs.
The reference polygons are not cadastral/survey boundaries. No district chain or
old-name mapping is invented. Geometry remains server-side.
"""
import argparse
import hashlib
import json
from pathlib import Path
import urllib.request
import zipfile

REVISION = "8b78ba5118715e1fa81769286724db79346abf52"
SOURCE = f"https://github.com/thanglequoc/vietnamese-provinces-database/tree/{REVISION}"
VERSION = "vn-2026-11-17-8b78ba5"


def rows(archive):
    seen = set()
    with zipfile.ZipFile(archive) as catalog:
        names = sorted(catalog.namelist(), key=lambda name: ("/wards/" in name, name))
        for name in names:
            if not name.endswith(".geojson"):
                continue
            value = json.loads(catalog.read(name))
            if len(value.get("features", [])) != 1:
                raise ValueError(f"Expected exactly one feature: {name}")
            feature = value["features"][0]
            properties = feature["properties"]
            kind = "commune" if "/wards/" in name else "province"
            code = properties["code"]
            parent = name.split("/")[1].split("_")[0]
            region_id = f"vn:{kind}:{code}"
            if region_id in seen or feature["geometry"]["type"] not in ("MultiPolygon", "Polygon"):
                raise ValueError(f"Invalid or duplicate region: {name}")
            seen.add(region_id)
            aliases = [properties.get("nameEn", ""), properties.get("fullNameEn", "")]
            if kind == "province" and code == "79":
                aliases += ["TPHCM", "TP HCM", "HCMC", "Sài Gòn"]
            yield dict(id=region_id, kind=kind, label=properties["fullName"],
                       parentId=f"vn:province:{parent}" if kind == "commune" else None,
                       aliases=[alias for alias in aliases if alias], catalogVersion=VERSION,
                       sourceUrl=SOURCE, geometry=feature["geometry"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", default=".local/qa/ux-v3/source/regions.zip")
    parser.add_argument("--output", default=".local/qa/ux-v3/source/regions.ndjson")
    args = parser.parse_args()
    archive, output = Path(args.archive), Path(args.output)
    if not archive.exists():
        archive.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(
            f"https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/{REVISION}/json/vn_provinces_wards_geojson.zip",
            archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != "3e44d87ec775fea9159b2d8625add8d81aa7ea1dc8fe0d89b772b34d488353ee":
        raise ValueError("Archive hash differs from pinned source")
    records = list(rows(archive))
    counts = {kind: sum(row["kind"] == kind for row in records) for kind in ("province", "commune")}
    if counts != {"province": 34, "commune": 3321}:
        raise ValueError(f"Unexpected coverage: {counts}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8", newline="\n") as target:
        for row in records:
            target.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    receipt = dict(source=SOURCE, version=VERSION, archiveSha256=hashlib.sha256(archive.read_bytes()).hexdigest(),
                   counts=counts, outputSha256=hashlib.sha256(output.read_bytes()).hexdigest(),
                   familiarDistrictCoverage=0, geometry="reference polygons; no invented old district mapping")
    output.with_suffix(".manifest.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(receipt, ensure_ascii=False))


if __name__ == "__main__":
    main()
