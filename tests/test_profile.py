import json
from pathlib import Path
import unittest
from tools.profile import EXPECTED, ROOT, MARKERS, read_markers, profile
from tools.inventory import RELEASES


class BuildEvidence(unittest.TestCase):
    def test_marker_validation(self):
        records = [ROOT + path.encode() for path in MARKERS.values()]
        self.assertEqual(read_markers(b"\0".join(records))["paths_relative_to_sdk"], MARKERS)
        for i in range(len(records)):
            with self.assertRaises(ValueError):
                read_markers(b"\0".join(records[:i]+records[i+1:]))

    def test_pinned_package(self):
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            profile(b"X8")

    def test_profile_report(self):
        path = Path(__file__).resolve().parents[1] / "reports" / "profile.json"
        reports = json.loads(path.read_text())
        self.assertEqual({r["release"] for r in reports}, set(EXPECTED))
        for entry in reports:
            version = entry["release"]
            self.assertEqual(RELEASES[entry["package_sha256"]][0],version)
            self.assertEqual(EXPECTED[version],entry["application_sha256"])
            self.assertEqual(entry["paths_relative_to_sdk"],MARKERS)
