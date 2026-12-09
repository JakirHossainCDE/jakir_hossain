"""Extract and validate the 64 district rows from the INFORM Bangladesh 2022 ADM2 workbook."""
import argparse
import csv
import json
from pathlib import Path
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
COLUMNS = {"flood": "Flood Risk ( Riverine and Flash Flood)", "drought": "Drought Risk",
           "erosion": "Riverbank Erosion", "landslide": "Landslide", "salinity": "Salinity Risk",
           "earthquake": "Earthquake Risk"}
ALIASES = {"Barisal": "Barishal", "Bogra": "Bogura", "Brahamanbaria": "Brahmanbaria",
           "Chittagong": "Chattogram", "Comilla": "Cumilla", "Jessore": "Jashore"}


def export(workbook):
    sheet = load_workbook(workbook, data_only=True, read_only=True)["INFORM District"]
    rows = sheet.values
    next(rows)
    columns = list(next(rows))
    indices = {k: columns.index(v) for k, v in COLUMNS.items()}
    source = {}
    for row in rows:
        if not isinstance(row[3], int):
            continue
        scores = {k: None if row[i] in ("x", None) else float(row[i]) for k, i in indices.items()}
        assert all(v is None or 0 <= v <= 10 for v in scores.values())
        assert row[2] not in source
        source[row[2]] = dict(district=row[2], division=row[1], geocode=row[3], **scores)
    folder = ROOT / "docs/data"
    context = json.loads((folder / "monitor.js").read_text().partition("=")[2].strip().rstrip(";"))
    names = [f["properties"]["name"] for f in context["districts"]["features"]]
    records = {name: source[ALIASES.get(name, name)] for name in names}
    assert len(records) == len(source) == len({r["geocode"] for r in records.values()}) == 64
    (folder / "district-indicators.js").write_text("window.DISTRICT_INDICATORS = " + json.dumps(records, indent=1) + ";\n")
    with (folder / "district-indicators.csv").open("w", newline="") as out:
        writer = csv.DictWriter(out, fieldnames=next(iter(records.values())).keys())
        writer.writeheader()
        writer.writerows(records.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    export(parser.parse_args().workbook)
