"""Check that an independent inventory matches the supplied reference."""
import json
from pathlib import Path
import sys

expected = Path(__file__).resolve().parents[1] / "reports" / "stock.json"
if json.loads(Path(sys.argv[1]).read_text()) != json.loads(expected.read_text()):
    sys.exit("Inventory differs from reports/stock.json")
print("Both release inventories match the reference report.")
