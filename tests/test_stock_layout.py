import json
from pathlib import Path
import struct
import unittest

from tools.inventory import check_layout, inspect, settings_names


class StockLayout(unittest.TestCase):
    def test_names_do_not_expose_values(self):
        data = (b"[zdsettings]\r\nXLR_PEQ_SELECT = private\r\n"
                b"hp_dsp_enable=88\n#rca_peq_enable=1\nunknown=other\n"
                b"not_dacxlrvolume=2\nxLR_peq_select=duplicate\n")
        self.assertEqual(settings_names(data), ["xlr_peq_select", "hp_dsp_enable"])

    def test_does_not_accept_arbitrary_packages(self):
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            inspect(b"X8" + bytes(94), layout=True)

    def test_header_cross_check(self):
        header = bytearray(96)
        struct.pack_into("<II4Q", header, 32, 10, 4, 7, 5, 2, 0)
        struct.pack_into("<I", header, 76, 10)
        groups = [{"declared_bytes": n} for n in (7, 5, 2, 0)]
        self.assertEqual(check_layout(header, groups), 24)
        for index in (32, 36, 40, 49, 60, 64, 76):
            altered = header.copy()
            altered[index] ^= 1
            with self.assertRaises(ValueError):
                check_layout(altered, groups)
        with self.assertRaises(ValueError):
            check_layout(header, groups[:3])

    def test_against_independent_inventory(self):
        root = Path(__file__).resolve().parents[1] / "reports"
        old, new = (json.loads((root / name).read_text())["packages"]
                    for name in ("stock.json", "stock-layout.json"))
        self.assertEqual(len(new), 2)
        for package, detail in zip(old, new):
            self.assertEqual(package["sha256"], detail["package_sha256"])
            self.assertEqual(detail["fixed_header_total_bytes"], 27787264)
            self.assertEqual(detail["backup_sha256"],
                             package["resources"]["/backup/B/ctrlboard.ini"]["sha256"])
            self.assertEqual([g["files"] for g in detail["groups"]], [16, 0, 0, 0])
            self.assertEqual(len(detail["selected_backup_keys"]), 14)
        self.assertEqual(new[0]["backup_sha256"], new[1]["backup_sha256"])
        self.assertEqual(new[0]["selected_backup_keys"], new[1]["selected_backup_keys"])
        def delta(field):
            return old[1]["resources"][field]["bytes"] - old[0]["resources"][field]["bytes"]
        growth = sum(delta(name) for name in old[0]["resources"])
        self.assertEqual(growth, new[1]["groups"][0]["payload_bytes"] -
                         new[0]["groups"][0]["payload_bytes"])
        self.assertEqual(new[1]["package_bytes"] - new[0]["package_bytes"],
                         growth + new[1]["initial_region_bytes"] - new[0]["initial_region_bytes"])
