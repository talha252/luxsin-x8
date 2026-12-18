"""Synthetic JSON only. No real labels, identifiers or photos."""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.board_record import LIMIT, main, parse_record


ABOUT = {"model": "X8", "controller_version": "1.0.31.0"}


def encode(**kwargs):
    return json.dumps({"about": ABOUT, **kwargs}).encode("utf-8")


class BoardRecordTest(unittest.TestCase):
    def rejected(self, body):
        with self.assertRaises(ValueError) as error:
            parse_record(body)
        self.assertEqual(str(error.exception), "Invalid or unsupported X8 record")

    def test_minimal_and_blank_optional_fields(self):
        expected = parse_record(encode())
        self.assertEqual(expected["observed"], {"about": ABOUT})
        self.assertEqual(expected["checks"], {
            "controller_vs_owner_report": "match", "model": "single_source",
            "hardware_revision": "not_reported", "pcb_revision": "not_reported",
        })
        optional = dict(ABOUT, dsp_version="", hardware_revision="", pcb_revision="")
        self.assertEqual(parse_record(encode(about=optional, rear={"model": "", "revision": ""})),
                         expected)

    def test_distinct_headings_remain_independent(self):
        about = dict(ABOUT, hardware_revision="A1", dsp_version="V2.3.0")
        rear = {"model": "X8", "pcb_revision": "1.2", "revision": "B"}
        result = parse_record(encode(about=about, rear=rear))
        self.assertEqual(result["observed"], {"about": about, "rear": rear})
        self.assertEqual(result["checks"]["model"], "match")
        for field in ("hardware_revision", "pcb_revision"):
            self.assertEqual(result["checks"][field], "single_source")

    def test_matching_and_conflicting_reports_never_verify_hardware(self):
        about = dict(ABOUT, controller_version="1.0.34.0", dsp_version="359",
                     hardware_revision="A2", pcb_revision="1.0")
        for value, expected in (("A2", "match"), ("B2", "conflict")):
            rear = {"model": "X8", "hardware_revision": value, "pcb_revision": "1.0"}
            result = parse_record(encode(about=about, rear=rear))
            self.assertEqual(result["checks"]["controller_vs_owner_report"], "different")
            self.assertEqual(result["checks"]["hardware_revision"], expected)
            self.assertEqual(result["checks"]["pcb_revision"], "match")
            self.assertEqual(result["verification"], {
                "board_identity": "unverified", "controller_variant": "unverified",
                "ram_boot": "unverified", "hardware_mute": "unverified",
                "independent_recovery": "unverified",
            })

    def test_required_fields_types_and_scope(self):
        for about in ({}, [], None, False, {"model": "X8"}, {"controller_version": "1.0.31.0"},
                      dict(ABOUT, model="X9"), dict(ABOUT, controller_version=""),
                      dict(ABOUT, model=""), dict(ABOUT, revision="1"), dict(ABOUT, serial="")):
            self.rejected(encode(about=about))
        for rear in (None, [], "X8", {"model": "X9"}, {"controller_version": "1.0.31.0"},
                     {"dsp_version": "354"}, {"notes": ""}):
            self.rejected(encode(rear=rear))
        for bad in (None, 0, 354, [], {}, True, " ", "A\n", "X8", "1.0.31.0"):
            self.rejected(encode(rear={"revision": bad}))
        self.rejected(encode(verification={"ram_boot": "verified"}))

    def test_identifiers_and_free_text_are_rejected_in_all_value_types(self):
        for value in ("192.168.0.1", "10.0.0.1", "::1", "00:00:00:00:00:00",
                      "SN00112233", "001122334455", "+90 555 000 0000", "private/name",
                      "https://example.invalid", "User Name", "A\u200b", "１２３", "354\0"):
            for key in ("model", "controller_version", "dsp_version", "pcb_revision"):
                self.rejected(encode(about={**ABOUT, key: value}))
            self.rejected(encode(rear={"revision": value}))
        self.rejected(encode(**{"private-key-name": "private-value"}))

    def test_invalid_json_duplicate_keys_and_input_limit(self):
        for body in (b"", b"\xff", b"null", b"[]", b"{}", b'{"about":NaN}',
                     b'{"about":{},' + encode()[1:],
                     encode().replace(b'"model":', b'"m\\u006fdel":"X8","model":'),
                     encode(rear={}).replace(b"{}", b'{"revision":"A","revision":"B"}'),
                     b"[" * 1024 + b"]" * 1024, encode() + b"extra",
                     encode().ljust(LIMIT + 1)):
            self.rejected(body)
        self.assertEqual(parse_record(encode().ljust(LIMIT)), parse_record(encode()))

    def test_cli_requires_one_explicit_regular_file_and_never_prints_paths(self):
        out, err = StringIO(), StringIO()
        with TemporaryDirectory() as tmp, redirect_stdout(out), redirect_stderr(err):
            path = Path(tmp) / "private-name"
            path.write_bytes(encode(serial="private-value"))
            link = path.with_suffix(".link")
            link.symlink_to(path)
            for args in ([], ["one", "two"], [tmp], [str(path)], [str(path)+"-missing"],
                         ["https://example.invalid"], ["//remote/server"], ["bad\0name"]):
                self.assertEqual(main(args), 2)
            path.write_bytes(encode())
            self.assertEqual(main([str(link)]), 2)
            self.assertEqual(out.getvalue(), "")
            self.assertEqual(main([str(path)]), 0)
            self.assertEqual(path.read_bytes(), encode())
        self.assertEqual(err.getvalue(), "")
        self.assertEqual(json.loads(out.getvalue()), parse_record(encode()))
