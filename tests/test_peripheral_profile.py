"""Offline tests without vendor packages or libucl installed."""
from hashlib import sha256
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from tools import peripheral_profile as pp
from tools.inventory import RELEASES
from tools.profile import EXPECTED, ROOT

VERSIONS = sorted(EXPECTED)


def fixture(version):
    """A synthetic decoded sample at the boundary after hash validation."""
    paths = [pp.DRIVER_PATHS[0], b"one.c" if version == VERSIONS[0] else b"two.c"]
    raw = b"".join(b"prefix" + ROOT + path + b"\x00" for path in paths + paths)
    raw += ROOT + b"ignored.cpp\x00" + ROOT + b"ignored.c.o\x00"
    raw += b":watchdog\x00unrelated-content\x00"
    if version == VERSIONS[1]:
        raw += pp.RECORDS["usb.standby_signal"] + b"\x00"
    return {"release": version, "application_sha256": EXPECTED[version],
            "package_sha256": "synthetic"}, raw


class PeripheralEvidence(unittest.TestCase):
    def test_pinned_packages_only(self):
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            pp.compare([b"not a known stock package"])

    def test_exact_nul_boundaries_and_adjacent_records(self):
        token = pp.RECORDS["audio.dac_test_i2c0"]
        bad = (b"\x00X" + token + b"\x00" + token.rstrip() + b"\x00"
               + token + b"longer\x00" + token)
        self.assertEqual(pp.record_count(bad, token), 0)
        self.assertEqual(pp.record_count(b"\x00" + (token + b"\x00") * 2, token), 2)

    @patch.object(pp, "verified_application", side_effect=fixture)
    def test_compare_sorted_fingerprints_and_no_arbitrary_content(self, _):
        report = pp.compare(reversed(VERSIONS))
        self.assertEqual(pp.compare(VERSIONS), report)
        self.assertEqual(report["record_counts"]["watchdog.device_label"], [1, 1])
        self.assertEqual(report["record_counts"]["usb.standby_signal"], [0, 1])
        self.assertEqual(report["shared_sdk_c_paths"], 1)
        self.assertEqual(report["distinct_sdk_c_paths_only_in_one_release"], 2)
        self.assertEqual(report["selected_shared_driver_paths"], [pp.DRIVER_PATHS[0].decode()])
        baseline = report["fingerprints"][VERSIONS[0]]
        self.assertEqual(baseline["sdk_c_paths"], 2)
        self.assertEqual(baseline["sdk_c_paths_sha256"],
                         sha256(b"one.c\n" + pp.DRIVER_PATHS[0] + b"\n").hexdigest())
        self.assertNotIn("unrelated-content", json.dumps(report))
        self.assertNotIn("one.c", json.dumps(report))

    @patch.object(pp, "verified_application", side_effect=fixture)
    def test_reject_duplicate_or_missing_release(self, _):
        with self.assertRaisesRegex(ValueError, "duplicate"):
            pp.compare([VERSIONS[0], VERSIONS[0]])
        with self.assertRaisesRegex(ValueError, "both"):
            pp.compare([VERSIONS[0]])

    def test_report_is_consistent_with_pins(self):
        path = Path(__file__).resolve().parents[1] / "reports" / "peripheral-profile.json"
        report = json.loads(path.read_text(encoding="utf-8"))
        self.assertEqual(report["release_order"], VERSIONS)
        self.assertEqual(report["shared_sdk_c_paths"], 64)
        self.assertEqual(report["distinct_sdk_c_paths_only_in_one_release"], 0)
        self.assertEqual(report["selected_shared_driver_paths"],
                         [p.decode() for p in pp.DRIVER_PATHS])
        for version in VERSIONS:
            evidence = report["fingerprints"][version]
            self.assertEqual(evidence["application_sha256"], EXPECTED[version])
            self.assertEqual(RELEASES[evidence["package_sha256"]][0], version)
            self.assertEqual(evidence["sdk_c_paths"], 64)
            self.assertEqual(evidence["sdk_c_paths_sha256"],
                             "afd9f6e7b6a95757eb64ee8898ddc98f23d0ea20346068dfd866772e8dcb1e12")
        added = {"usb.standby_mode_setting", "usb.standby_connection", "usb.standby_signal",
                 "wifi.sdio_probe_reset", "wifi.sdio_probe_rssi"}
        counts = report["record_counts"]
        self.assertEqual(set(counts), set(pp.RECORDS))
        for name, pair in counts.items():
            expected = [0, 1] if name in added else [1, 0] if name == "wifi.link_down_retry" else [1, 1]
            self.assertEqual(pair, expected, name)
