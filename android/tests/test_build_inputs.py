"""Exercise release naming and the runtime asset checks without building an APK."""
from pathlib import Path
import sys
import tempfile
import unittest
from xml.etree import ElementTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_apk import (ANDROID, ASSET_EXTENSIONS, HERE, LEGACY_ID, PARALLEL_ID, REQUIRED_ASSETS,
                       default_output, parallel_manifest, require_assets, stage)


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

    def test_parallel_provider_and_unexpected_manifest(self):
        source = HERE / "AndroidManifest.xml"
        original = source.read_bytes()
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "AndroidManifest.xml"
            doc = ElementTree.fromstring(original)
            parallel_manifest(doc, target)
            staged = ElementTree.parse(target).getroot()
            self.assertEqual(source.read_bytes(), original)
            self.assertEqual(staged.get("package"), LEGACY_ID)  # AAPT renames at link time.
            self.assertEqual(staged.find("application/provider").get(ANDROID + "authorities"),
                             PARALLEL_ID + ".updates")
            self.assertNotEqual(LEGACY_ID, PARALLEL_ID)
            for change in ("package", "authority", "second provider"):
                with self.subTest(change=change):
                    doc = ElementTree.fromstring(original)
                    if change == "package":
                        doc.set("package", "org.invalid")
                    elif change == "authority":
                        doc.find("application/provider").set(ANDROID + "authorities", "org.invalid")
                    else:
                        ElementTree.SubElement(doc.find("application"), "provider")
                    with self.assertRaises(SystemExit):
                        parallel_manifest(doc, target)

    def test_tutorial_and_studio_require_all_staged_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target = Path(tmp) / "source", Path(tmp) / "target"
            source.mkdir()
            for name in REQUIRED_ASSETS:
                (source / name).write_bytes(b"fixture")
            stage(source, target, ASSET_EXTENSIONS)
            require_assets(target)
            for name in ("eq-advisor.js", "eq-handoff.js", "eq-timing.js",
                         "tutorial.css", "tutorial.js", "graph-studio.js", "eq-history.js",
                         "eq-history.css", "eq-assist.js", "eq-assist.css", "blind-test.js",
                         "blind-test.css"):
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
