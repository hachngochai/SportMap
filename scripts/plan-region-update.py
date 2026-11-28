"""Compare two prepared region NDJSON snapshots; emits a review plan, never DB writes.

python scripts/plan-region-update.py current.ndjson candidate.ndjson --output plan.json
IDs referenced by cities/profiles must not be deleted or repurposed. This plan is
input to an additive operator migration, not permission to run it on hosted.
"""
import argparse
import hashlib
import json
from pathlib import Path


def read(path):
    records = {}
    with Path(path).open(encoding="utf-8") as source:
        for line in source:
            row = json.loads(line)
            if row["id"] in records:
                raise ValueError("Duplicate region ID")
            records[row["id"]] = row
    for row in records.values():
        if row["parentId"] and row["parentId"] not in records:
            raise ValueError("Missing parent")
    return records


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def plan(current, candidate):
    removed = sorted(set(current) - set(candidate))
    changed = []
    for key in sorted(set(current) & set(candidate)):
        fields = [field for field in ("label", "parentId", "kind", "aliases", "geometry", "sourceUrl")
                  if current[key].get(field) != candidate[key].get(field)]
        if fields:
            changed.append(dict(id=key, fields=fields,
                                before=digest(current[key]), after=digest(candidate[key]),
                                requiresGeometryAndLegacyReview="geometry" in fields or "parentId" in fields,
                                requiresSourceReview="sourceUrl" in fields))
    return dict(applied=False, currentHash=digest(current), candidateHash=digest(candidate),
                currentVersions=sorted({r["catalogVersion"] for r in current.values()}),
                candidateVersions=sorted({r["catalogVersion"] for r in candidate.values()}),
                added=sorted(set(candidate)-set(current)), removed=removed, changed=changed,
                blocked=bool(removed) or any("kind" in r["fields"] for r in changed),
                rule="No deletion/reuse of referenced IDs. Retain old ID and reviewed source/version; ambiguous old districts require explicit scoped geometry, never address contains or a city center.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("current")
    parser.add_argument("candidate")
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    receipt = plan(read(args.current), read(args.candidate))
    Path(args.output).write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in receipt.items() if key != "changed"}, ensure_ascii=True))
