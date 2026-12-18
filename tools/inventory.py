"""Offline inventory of two known retail X8 releases. Never writes a firmware file."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys
from xml.etree import ElementTree
from zlib import crc32


RELEASES = {
    "0308fa6b5b0dacdd3e5b1c68ea0c6ff0f00d36c655b6ad0e232b0c77be721033":
        ("1.0.31.0", "https://am.luxsinaudio.com/ota/202609/x8/f4f1c/LUXSIN_X8.PKG"),
    "dcd246420ddb98839e9d925d90a12c97c5ba39468f13686bf49ce20d30ed710f":
        ("1.0.34.0", "https://am.luxsinaudio.com/ota/202610/x8/0cfd3/LUXSIN_X8.PKG"),
}
MAX_BYTES = 16 * 1024 * 1024


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def u32(data, at):
    check(0 <= at <= len(data) - 4, "truncated field")
    return struct.unpack_from("<I", data, at)[0]


def section(data):
    return {"bytes": len(data), "sha256": sha256(data).hexdigest()}


def dsp_index(blob):
    """Cross-check the nested AOTA directory and OTA XML, returning metadata only."""
    check(blob.startswith(b"AOTA") and len(blob) >= 1024, "missing AOTA header")
    count = u32(blob, 12)
    table, start = struct.unpack_from("<HH", blob, 16)
    check(1 < count <= 16 and table == 512 and table + count * 32 <= start
          and start <= len(blob) == u32(blob, 20), "invalid AOTA dimensions")
    check(crc32(blob[start:]) == u32(blob, 24), "AOTA data CRC mismatch")
    entries = {}
    end = start
    for n in range(count):
        name, offset, size, _, expected = struct.unpack_from("<16s4I", blob, table + n*32)
        name = name.split(b"\0", 1)[0].decode("ascii")
        check(name and name not in entries and end <= offset and size > 0
              and offset + size <= len(blob), "bad AOTA entry")
        end = offset + size
        part = blob[offset:end]
        check(crc32(part) == expected, "AOTA entry CRC mismatch")
        entries[name] = {**section(part), "crc32": f"{expected:08x}"}
        if name == "ota.xml":
            check(size <= 16384 and b"<!" not in part, "unexpected metadata format")
            xml = ElementTree.fromstring(part)
    check("ota.xml" in entries and xml.tag == "ota_firmware", "no OTA metadata")
    board = xml.findtext("firmware_version/board_name")
    version = xml.findtext("firmware_version/version_name")
    check(board and version, "missing version or target")
    partitions = xml.findall("partitions/partition")
    check(len(partitions) == count - 1 == int(xml.findtext("partitions/partitionsNum")),
          "partition count mismatch")
    manifest = {}
    for p in partitions:
        key = p.findtext("file_name")
        check(key in entries and key != "ota.xml" and key not in manifest,
              "inconsistent manifest name")
        entry = entries[key]
        check(entry["bytes"] == int(p.findtext("file_size"), 0)
              and int(entry["crc32"], 16) == int(p.findtext("checksum"), 0),
              "manifest and package directory disagree")
        manifest[key] = {**entry, "type": p.findtext("type")}
    return {"board_label": board, "build": version, "partitions": manifest}


def settings_names(item):
    """Compare only explicit key names from the packaged backup, never values."""
    keys = set()
    for line in item.splitlines():
        name, sep, _ = line.partition(b"=")
        if sep:
            keys.add(name.strip().lower())
    names = ["dacbootvolume", "dacoutput", "dacxlrvolume", "dacrcavolume", "dacheadsetvolume"]
    names.extend(f"{route}_{setting}" for route in ("xlr", "rca", "hp")
                 for setting in ("peq_enable", "peq_select", "dsp_enable"))
    return [name for name in names if name.encode("ascii") in keys]


def check_layout(data, volumes):
    # Four length fields in these two pinned headers are repeated as resource
    # group descriptors. Preserve the zero rather than interpreting it.
    check(len(data) >= 96 and u32(data, 36) == len(volumes) == 4, "unexpected volume count")
    declared = struct.unpack_from("<4Q", data, 40)
    check(tuple(v["declared_bytes"] for v in volumes) == declared,
          "header and group lengths disagree")
    check(u32(data, 32) == u32(data, 76), "prefix lengths disagree")
    return u32(data, 32) + sum(declared)


def inspect(data, *, layout=False):
    identity = section(data)
    match = RELEASES.get(identity["sha256"])
    check(match, "unknown SHA-256, only the two documented X8 packages are supported")
    release, url = match
    check(data[96:104] == b"SMEDIA02" and b"ITE Tech. Corp." in data[:256],
          "unrecognized image marker")
    end = 96 + u32(data, 92)
    check(96 < end <= len(data), "invalid initial region")
    result = {"release": release, "source": url, **identity,
              "SMEDIA02_region": section(data[96:end]), "resources": {}}
    volumes = []
    route_keys = None
    pos = end
    skipped = 0
    while pos < len(data) - 8:
        tag = u32(data, pos)
        pos += 4
        if tag == 4:
            if layout:
                check(pos + 12 <= len(data) and u32(data, pos) == 0,
                      "unexpected group descriptor")
                size, = struct.unpack_from("<Q", data, pos + 4)
                volumes.append({"declared_bytes": size, "files": 0, "payload_bytes": 0})
            pos += 12
            continue
        check(tag in (5, 6), "unsupported record")
        length = u32(data, pos)
        pos += 4
        check(1 < length < 256 and pos + length <= len(data)
              and data[pos + length - 1] == 0, "bad path length")
        name = data[pos:pos+length-1].decode("ascii")
        pos += length
        if tag == 5:
            continue
        size = u32(data, pos)
        pos += 4
        check(pos + size <= len(data), "truncated resource")
        begin = pos
        pos += size
        if layout:
            check(volumes, "resource outside a group")
            volumes[-1]["files"] += 1
            volumes[-1]["payload_bytes"] += size
        # No certificate names, data, individual sizes or fingerprints.
        if name.startswith("/ca/"):
            skipped += 1
            continue
        item = data[begin:pos]
        check(name not in result["resources"], "duplicate resource")
        result["resources"][name] = section(item)
        if layout and name == "/backup/B/ctrlboard.ini":
            route_keys = settings_names(item)
        if name == "/ota/paw.bin":
            result["dsp"] = dsp_index(item)
        elif name == "/ota/paw_version.txt":
            result["paw_version_text"] = item.decode("ascii").strip()
        elif name == "/ts.conf":
            result["touch_module"] = item.splitlines()[0].split()[1].decode("ascii")
        elif name == "/template.itu":
            check(item[:4] == b"ITU\0", "unknown UI header")
    check(pos == len(data)-8 and u32(data, pos) == 0 and "dsp" in result
          and "/template.itu" in result["resources"], "incomplete package")
    if layout:
        check(route_keys is not None, "missing settings resource")
        return {
            "release": release, "package_sha256": identity["sha256"],
            "package_bytes": len(data), "initial_region_bytes": end - 96,
            "fixed_header_total_bytes": check_layout(data, volumes), "groups": volumes,
            "backup_sha256": result["resources"]["/backup/B/ctrlboard.ini"]["sha256"],
            "selected_backup_keys": route_keys,
            "scope": "Package declarations only. Physical flash and installed settings unknown.",
        }
    result["excluded_records"] = skipped
    return result


def compare(a, b):
    def changes(first, second):
        return {name: ("added" if name not in first else "removed" if name not in second
                       else "same" if first[name]["sha256"] == second[name]["sha256"]
                       else "changed") for name in sorted(first.keys() | second.keys())}
    return {"from": a["release"], "to": b["release"],
            "initial_region_changed": a["SMEDIA02_region"] != b["SMEDIA02_region"],
            "resources": changes(a["resources"], b["resources"]),
            "nested_partitions": changes(a["dsp"]["partitions"], b["dsp"]["partitions"])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--layout", action="store_true",
                        help="Check volume lengths and selected packaged route keys")
    parser.add_argument("packages", nargs="+", type=Path, help="one or two original .PKG files")
    args = parser.parse_args()
    if len(args.packages) > 2:
        parser.error("expected one or two packages")
    reports = []
    try:
        for path in args.packages:
            with path.open("rb") as f:
                data = f.read(MAX_BYTES + 1)
            check(len(data) <= MAX_BYTES, "package exceeds analysis size limit")
            reports.append(inspect(data, layout=args.layout))
    except (OSError, ValueError, ElementTree.ParseError) as exc:
        print(f"Inventory stopped: {exc}", file=sys.stderr)
        return 1
    result = {"packages": reports}
    if len(reports) == 2 and not args.layout:
        result["comparison"] = compare(*reports)
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
