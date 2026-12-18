"""Compare allow-listed controller build evidence from two pinned stock packages.

This optional offline check uses libucl1. It emits hashes and counts only,
never application bytes, user information, firmware addresses or images.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

if __package__:
    from .inventory import MAX_BYTES, check
    from .profile import EXPECTED, ROOT, verified_application
else:
    from inventory import MAX_BYTES, check
    from profile import EXPECTED, ROOT, verified_application


# Match complete, NUL-delimited records. Case and trailing whitespace matter.
# Do not turn up arbitrary strings or treat a build label as a live observation.
RECORDS = {
    "display.backlight": b":backlight",
    "display.screen": b":screen",
    "display.pitch_check": b"check alignment ithLcdGetPitch():%d\n",
    "display.mipi_disable_label": b"disable mipi----------------",
    "touch.ft6336u": b"ft6336u",
    "touch.init_complete": b"TP initial has finished(%d)\n",
    "touch.wake_pin_warning": b"NOT initial TOUCH_GPIO_WAKE_PIN",
    "bus.iic_init_error": b"IicInitDeviceHw() fail.",
    "bus.iic_nack": b"iic NACK(status=0x%lx)!\n",
    "audio.dac_test_i2c0": b"I2C0 dac test value = %#x\n",
    "audio.dac_test_i2c2": b"I2C2 dac test value = %#x\n",
    "audio.cs43198_clock": b"cs43198_dac_set_clk,use_xti:%d,sample:%d\n",
    "audio.i2s_init_dac": b"i2s_init_DAC",
    "audio.mute_thread": b"dac_mute_thread",
    "storage.nor_init": b"NorInitial",
    "storage.nor_ready_error": b"--- NOR wait Ready Fail !!!! ---",
    "storage.nand_label": b":nand",
    "watchdog.device_label": b":watchdog",
    "watchdog.dma_timeout": b" dma ch%d watchdog timeout \n",
    "usb.standby_mode_setting": b"zdsettings:usbStandbyDetect",
    "usb.standby_connection": b"usb_standby_detect_connect",
    "usb.standby_signal": b"usb_standby_detect_signal",
    "wifi.sdio_probe_error": b"[WiFi] SDIO WiFi Probe failed!",
    "wifi.sdio_probe_success": b"[WiFi] SDIO WiFi Probe done !",
    "wifi.sdio_probe_reset": b"wifi sdio probe failed, reset wifi module.",
    "wifi.sdio_probe_rssi": b"wifi sdio probe ok, rssi:%d\n",
    "wifi.link_down_retry": b"_WifiMgr_Sta_Link_Down_Cb begin %d retry \n",
}
DRIVER_PATHS = (
    b"sdk/driver/ith/ith_cmdq.c",
    b"sdk/driver/ith/ith_dma_axi.c",
    b"sdk/driver/ith/ith_ir.c",
    b"sdk/driver/ith/ith_vmem.c",
    b"sdk/driver/itp/itp_codec.c",
    b"sdk/driver/itp/usbhcc/itp_usbh_mst.c",
)
SDK_PATH = re.compile(re.escape(ROOT) + rb"([A-Za-z0-9_./+-]+\.c)\x00")


def record_count(raw, record):
    # Allow adjacent literal records to share their delimiter.
    pos, count = 0, 0
    needle = b"\x00" + record + b"\x00"
    while True:
        hit = raw.find(needle, pos)
        if hit == -1:
            return count
        count += 1
        pos = hit + len(needle) - 1


def inspect(package):
    meta, raw = verified_application(package)
    paths = set(SDK_PATH.findall(raw))
    check(bool(paths), "SDK source-path inventory is empty")
    digest = sha256(b"".join(path + b"\n" for path in sorted(paths))).hexdigest()
    evidence = {key: meta[key] for key in ("package_sha256", "application_sha256")}
    evidence.update(sdk_c_paths=len(paths), sdk_c_paths_sha256=digest)
    counts = {name: record_count(raw, token) for name, token in RECORDS.items()}
    return meta["release"], evidence, paths, counts


def compare(packages):
    versions = sorted(EXPECTED)
    reports = {}
    for package in packages:
        version, evidence, paths, counts = inspect(package)
        check(version not in reports, "duplicate release")
        reports[version] = (evidence, paths, counts)
    check(sorted(reports) == versions, "supply both pinned releases")
    a, b = (reports[v][1] for v in versions)
    return {
        "scope": "Static controller build records only. Wiring and execution remain unverified.",
        "release_order": versions,
        "fingerprints": {v: reports[v][0] for v in versions},
        "shared_sdk_c_paths": len(a & b),
        "selected_shared_driver_paths": [p.decode("ascii") for p in DRIVER_PATHS if p in a & b],
        "distinct_sdk_c_paths_only_in_one_release": len(a ^ b),
        "record_counts": {name: [reports[v][2][name] for v in versions] for name in RECORDS},
    }


def read(path):
    with path.open("rb") as stream:
        return stream.read(MAX_BYTES + 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packages", type=Path, nargs=2)
    args = parser.parse_args()
    try:
        report = compare(read(path) for path in args.packages)
    except (OSError, ValueError) as error:
        sys.exit(f"Peripheral check stopped: {error}")
    print(json.dumps(report, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
