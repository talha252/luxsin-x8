"""Check selected build markers in exactly two published X8 package versions.

This optional, offline tool needs libucl (Debian libucl1). It reads only the
known application container, keeps decompressed data in memory, and reports
metadata. No executable or firmware files are produced.
"""
import argparse
import ctypes as ct
import ctypes.util
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys

if __package__:
    from .inventory import RELEASES, MAX_BYTES, check, u32
else:
    from inventory import RELEASES, MAX_BYTES, check, u32

MARKERS = {
    "project": "project/luxsin_x8/backup.c",
    "graphics": "sdk/itu/share/itu_renderer/it9860/itu_m2d.c",
    "rtos_adapter": "sdk/driver/itp/itp_posix_openrtos.c",
}
ROOT = b"/SDK_V2.4.8.0/ite_sdk/"
EXPECTED = {
    "1.0.31.0": "b968828f0a5de53a32b1f05370495af8a0f2a56b825e599da554798f11adae87",
    "1.0.34.0": "5b3736680ebaac4489903567d0e35806a429f789827b0d1dab0e8a38a4082bd3",
}


def read_markers(raw):
    found = {key: path for key, path in MARKERS.items() if ROOT + path.encode() in raw}
    check(found == MARKERS, "one or more expected build paths missing")
    return {"sdk_path_fragment": ROOT.decode(), "paths_relative_to_sdk": found}


def verified_application(package):
    """Return the public metadata and verified, in-memory application bytes."""
    digest = sha256(package).hexdigest()
    check(digest in RELEASES, "unknown package SHA-256")
    version, _ = RELEASES[digest]
    limit = 96 + u32(package, 92)
    index = package.index(b"SMAZ", 96, 2048) + 8
    check(96 < index < limit <= len(package), "unexpected container")
    library = ct.CDLL(ctypes.util.find_library("ucl") or "libucl.so.1")
    decode = library.ucl_nrv2e_decompress_safe_8
    decode.argtypes = [ct.c_char_p, ct.c_uint, ct.c_void_p, ct.POINTER(ct.c_uint), ct.c_void_p]
    decode.restype = ct.c_int
    raw = bytearray()
    for _ in range(8):
        expected, packed = struct.unpack_from(">II", package, index)
        index += 8
        check(0 < expected <= 524288 and 0 < packed <= 524288 and index+packed <= limit,
              "invalid block dimensions")
        buffer = ct.create_string_buffer(expected)
        actual = ct.c_uint(expected)
        status = decode(package[index:index+packed], packed, buffer, ct.byref(actual), None)
        check(status == 0 and actual.value == expected, "block verification failed")
        raw.extend(buffer.raw)
        index += packed
    fingerprint = sha256(raw).hexdigest()
    check(fingerprint == EXPECTED[version], "unexpected application fingerprint")
    return {"release": version, "package_sha256": digest,
            "application_bytes": len(raw), "application_sha256": fingerprint,
            **read_markers(raw)}, raw


def profile(package):
    metadata, _ = verified_application(package)
    return metadata


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packages", type=Path, nargs=2)
    args = parser.parse_args()
    reports = []
    try:
        for path in args.packages:
            with path.open("rb") as f:
                reports.append(profile(f.read(MAX_BYTES+1)))
        check({p["release"] for p in reports} == set(EXPECTED), "supply both releases")
    except (OSError, ValueError) as error:
        sys.exit(f"Profile check stopped: {error}")
    print(json.dumps(sorted(reports, key=lambda p: p["release"]), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
