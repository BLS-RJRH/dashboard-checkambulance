"""Prepare manual isolated STAGING CSVs from a read-only Sheets display TSV sample.
No network, DB writes, full-snapshot promotion, or automatic scheduling.
Run only on an approved sample, store outputs outside Git, never commit raw CSVs.
"""
import argparse
import csv
import hashlib
import json
import os
import uuid
from pathlib import Path

def canonical(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

def digest(value):
    return hashlib.sha256(canonical(value).encode("utf-8")).hexdigest()

def read_sample(path, expected):
    if not isinstance(expected, int) or isinstance(expected, bool) or expected < 1:
        raise ValueError("EXPECTED_COUNT_REQUIRED")
    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f, delimiter="\t", strict=True))
    if len(rows) != expected or any(len(row) != 43 for row in rows):
        raise ValueError("ROW_OR_WIDTH_MISMATCH")
    if any(not any(cell.strip() for cell in row) for row in rows):
        raise ValueError("EMPTY_SOURCE_ROW")
    return rows

def build_sample(rows, start):
    if not isinstance(start, int) or start < 2:
        raise ValueError("INVALID_SOURCE_ORDINAL")
    if not rows or any(len(r) != 43 or not all(isinstance(c, str) for c in r) for r in rows):
        raise ValueError("ROW_OR_WIDTH_MISMATCH")
    row_hashes = [(start + i, digest(row)) for i, row in enumerate(rows)]
    rid = str(uuid.uuid4())
    return rid, digest(row_hashes), row_hashes

def prepare(input_path, repeated_path, output, expected, start):
    rows = read_sample(input_path, expected)
    repeated = read_sample(repeated_path, expected)
    if rows != repeated:
        raise ValueError("SOURCE_CHANGED_DURING_READ")
    output = Path(output).resolve()
    if any((p / ".git").exists() for p in (output, *output.parents)):
        raise ValueError("OUTPUT_MUST_BE_OUTSIDE_GIT")
    # Use a fresh directory, never overwrite prior evidence.
    output.mkdir(mode=0o700, parents=False, exist_ok=False)
    run_id, manifest, hashes = build_sample(rows, start)
    source_name = f"inspection-manual-sample-A{start}-AQ{start+expected-1}"
    def csv_out(name, fields, values):
        with os.fdopen(os.open(output / name, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(fields)
            w.writerows(values)
    csv_out("sample-run.csv", ["id","source_name","status","expected_rows","content_sha256"],
            [[run_id,source_name,"staging",expected,manifest]])
    csv_out("sample-rows.csv", ["run_id","row_number","raw_cells","row_sha256"],
            [[run_id,n,canonical(row),h] for row,(n,h) in zip(rows,hashes)])
    return {"run_id":run_id,"expected_rows":expected,"manifest":manifest,
            "status":"staging","active":False}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input", required=True, type=Path)
    p.add_argument("--repeat", required=True, type=Path)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--expected", required=True, type=int)
    p.add_argument("--start-row", required=True, type=int)
    a = p.parse_args()
    if a.input.resolve() == a.repeat.resolve():
        p.error("Use two independent source reads")
    print(canonical(prepare(a.input,a.repeat,a.out,a.expected,a.start_row)))

if __name__ == "__main__":
    main()
