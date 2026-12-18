import contextlib
import gzip
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.status import LIMIT, main, parse_status


EXPECTED = {"device": "Luxsin-X8", "version": 10340, "input": 5, "output": 3,
            "uac_ver": 0, "dsp_enable": 1}
# Fixed synthetic custom-Base64 fixture with an extra field that must be dropped.
WIRE = (b"nEVtkJkyj5erArVYmJqFNI1cIPprXMV5kJVFNI6gUsxDYPY3YMirNI2imJCrAsebUv64"
        b"mTL4mMU8YEirmIRsJ0kulrU8YMirkTZiJ5fgjIVbkHU8YHirOIRsUsxrl5fslvf3Uw3=")


class OfflineStatus(unittest.TestCase):
    def test_transport(self):
        for raw in (WIRE, gzip.compress(WIRE), json.dumps(EXPECTED).encode(),
                    WIRE[:80]+b"\r\n"+WIRE[80:]):
            self.assertEqual(parse_status(raw), EXPECTED)

    def test_no_identifiers(self):
        raw = b'{"device":"Luxsin-X8","version":7,"mac":"secret","bt_name":"secret","ssid":"private","nested":{"output":1}}'
        self.assertEqual(parse_status(raw), {"device": "Luxsin-X8", "version": 7})

    def test_reject_invalid_fields(self):
        for k, bad in (("device","Luxsin-X9"), ("device","Luxsin-X8 other"),
                       ("version",True), ("version",1.1), ("version","secret"),
                       ("version",-1), ("version",2**32), ("input",6), ("output",4),
                       ("dsp_enable",True), ("uac_ver","1"), ("input",None)):
            with self.subTest(k=k, bad=bad), self.assertRaises(ValueError):
                parse_status(json.dumps({**EXPECTED,k:bad}).encode())

    def test_reject_malformed(self):
        zipped = gzip.compress(WIRE)
        for data in (b"", b"?", b"{}", WIRE[:-1], zipped[:-1], zipped+zipped,
                     b'{"device":"Luxsin-X8","version":4,"version":5}',
                     b" "*LIMIT+WIRE, gzip.compress(b" "*LIMIT+WIRE),
                     b'{"device":"Luxsin-X8","version":7,"mac":NaN}'):
            with self.assertRaises(ValueError):
                parse_status(data)

    def test_cli_private_failure(self):
        stdout, stderr = io.StringIO(), io.StringIO()
        with TemporaryDirectory() as tmp, contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
            path = Path(tmp) / "sensitive-name"
            path.write_bytes(b"private-identifier")
            for args in ([], [str(path)], ["https://example.invalid"], [str(path)+"-missing"]):
                self.assertEqual(main(args),2)
            self.assertEqual(stdout.getvalue(),"")
            path.write_bytes(gzip.compress(WIRE))
            self.assertEqual(main([str(path)]),0)
        self.assertEqual(json.loads(stdout.getvalue()),EXPECTED)
        self.assertEqual(stderr.getvalue(),"")
