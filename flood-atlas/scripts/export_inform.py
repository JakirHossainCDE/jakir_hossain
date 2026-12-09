"""Print the six official district components for updating the dashboard snapshot."""
import json
from pathlib import Path
from openpyxl import load_workbook
import sys
book = load_workbook(sys.argv[1], read_only=True, data_only=True)
records = {}
for row in book["INFORM District"].values:
    if isinstance(row[3], int):
        records[row[2]] = [row[1], row[3], *[v if isinstance(v,(float,int)) else None for v in (row[5],row[11],row[10],row[7],row[8],row[4])]]
assert len(records) == 64
print("INFORM_ROWS=" + json.dumps(records,separators=(",",":")))
