import json
from pathlib import Path
import struct
import unittest
from tools.inventory import RELEASES, compare, dsp_index, inspect


class Reports(unittest.TestCase):
    def setUp(self):
        self.report = json.loads((Path(__file__).resolve().parents[1] /
                                  "reports" / "stock.json").read_text())

    def test_repeat_comparison(self):
        a, b = self.report["packages"]
        self.assertEqual(compare(a, b), self.report["comparison"])
        self.assertEqual([a["bytes"], b["bytes"]], [7331170,7454030])
        self.assertEqual(a["dsp"]["board_label"], b["dsp"]["board_label"])
        self.assertEqual(sum(v == "changed" for v in
                         self.report["comparison"]["nested_partitions"].values()), 3)

    def test_identity_and_exclusions(self):
        for pkg in self.report["packages"]:
            self.assertEqual(RELEASES[pkg["sha256"]],(pkg["release"],pkg["source"]))
            self.assertEqual(len(pkg["dsp"]["partitions"]),7)
            self.assertEqual(len(pkg["resources"]),14)
            self.assertFalse(any(k.startswith("/ca/") for k in pkg["resources"]))

    def test_unrecognized_file(self):
        for data in (b"",b"1.0"+bytes(93)+b"SMEDIA02"):
            with self.assertRaisesRegex(ValueError,"SHA-256"):
                inspect(data)

    def test_incomplete_metadata(self):
        with self.assertRaisesRegex(ValueError,"header"):
            dsp_index(b"AOTA")
        data = bytearray(2048)
        data[:4] = b"AOTA"
        struct.pack_into("<IHHI",data,12,8,512,1024,2048)
        with self.assertRaisesRegex(ValueError,"CRC"):
            dsp_index(data)
