"""Run against a real signed candidate with a disposable copy of the stable pointer."""
import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from publish_approved import DEFAULT_SDK, FEED, HERE, promote


class ApprovalTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.approval = self.root / "approved.json"
        self.approval.write_bytes((HERE / "approved.json").read_bytes())
        self.data = json.loads(self.approval.read_bytes())
        name = "X8-Monitor-v" + self.data["versionName"] + ".apk"
        self.apk = self.root / name
        shutil.copyfile(FEED / name, self.apk)
        self.pointer = self.root / "stable.json"
        self.previous = dict(self.data, versionName="0.0.1", versionCode=1)
        self.pointer.write_text(json.dumps(self.previous))

    def promote(self):
        promote(self.approval, self.root, Path(DEFAULT_SDK))

    def rejected(self):
        old = self.pointer.read_bytes()
        with self.assertRaises(SystemExit):
            self.promote()
        self.assertEqual(old, self.pointer.read_bytes())

    def test_publish_and_replay(self):
        self.promote()
        self.assertEqual(self.approval.read_bytes(), self.pointer.read_bytes())
        self.promote()
        self.assertEqual(self.approval.read_bytes(), self.pointer.read_bytes())

    def test_wrong_digest(self):
        self.approval.write_text(json.dumps(dict(self.data, sha256="0"*64), indent=2)+"\n")
        self.rejected()

    def test_downgrade(self):
        self.pointer.write_text(json.dumps(dict(self.previous, versionCode=self.data["versionCode"]+1)))
        self.rejected()

    def test_reused_name(self):
        self.pointer.write_text(json.dumps(dict(self.previous, versionName=self.data["versionName"])))
        self.rejected()

    def test_missing_build(self):
        self.apk.unlink()
        self.rejected()


if __name__ == "__main__":
    unittest.main()
