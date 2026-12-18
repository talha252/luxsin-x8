"""Exercise release naming and the runtime asset checks without building an APK."""
from pathlib import Path
import sys
import tempfile
import unittest
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_apk import ANDROID, ASSET_EXTENSIONS, HERE, REQUIRED_ASSETS, default_output, require_assets, stage


class BuildInputsTest(unittest.TestCase):
    def test_manifest_controls_default_name(self):
        manifest = ElementTree.parse(HERE / "AndroidManifest.xml").getroot()
        version = manifest.attrib[ANDROID + "versionName"]
        self.assertEqual(default_output(HERE, manifest),
                         HERE.parent / "build" / f"X8-Monitor-v{version}.apk")
        manifest.set(ANDROID + "versionName", "2.32.12")
        self.assertEqual(default_output(HERE, manifest).name, "X8-Monitor-v2.32.12.apk")
        manifest.set(ANDROID + "versionName", "../2.32.12")
        with self.assertRaises(SystemExit):
            default_output(HERE, manifest)

    def test_tutorial_is_required_in_staged_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target = Path(tmp) / "source", Path(tmp) / "target"
            source.mkdir()
            for name in REQUIRED_ASSETS:
                (source / name).write_bytes(b"fixture")
            stage(source, target, ASSET_EXTENSIONS)
            require_assets(target)
            for name in ("tutorial.css", "tutorial.js"):
                with self.subTest(asset=name):
                    path = target / name
                    path.unlink()
                    with self.assertRaisesRegex(SystemExit, name):
                        require_assets(target)
                    path.touch()
                    with self.assertRaisesRegex(SystemExit, name):
                        require_assets(target)
                    path.write_bytes(b"restored")


if __name__ == "__main__":
    unittest.main()
