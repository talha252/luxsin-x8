"""Read a saved X8 syncData response offline. Print only six allowlisted fields.

Usage: python3 -B tools/status.py /local/path/to/status.bin
Input may be a gzip body, custom Base64 text, or decoded UTF-8 JSON.
The version is an opaque integer. It cannot identify a board revision.
"""
import base64
import json
from pathlib import Path
import sys
import zlib


LIMIT = 256 * 1024
DECODE = bytes.maketrans(
    b"KLMPQRSTUVWXYZABCGHdefIJjkNOlmnopqrstuvwxyzabcghiDEF34501289+67/",
    b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
)
OPTIONAL = {"input": 5, "output": 3, "uac_ver": 1, "dsp_enable": 1}


def _unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError("Duplicate field")
    return result


def _invalid_number(_):
    raise ValueError("Invalid number")


def _parse(body):
    if not 0 < len(body) <= LIMIT:
        raise ValueError
    if body.startswith(b"\x1f\x8b"):
        stream = zlib.decompressobj(16 + zlib.MAX_WBITS)
        body = stream.decompress(body, LIMIT + 1)
        if len(body) > LIMIT or not stream.eof or stream.unused_data or stream.unconsumed_tail:
            raise ValueError
    body = body.strip()
    if not body.startswith(b"{"):
        encoded = b"".join(body.split()).translate(DECODE)
        body = base64.b64decode(encoded, validate=True)
        if base64.b64encode(body) != encoded:
            raise ValueError
    value = json.loads(body.decode("utf-8"), object_pairs_hook=_unique, parse_constant=_invalid_number)
    if not isinstance(value, dict) or value.get("device") != "Luxsin-X8":
        raise ValueError
    version = value.get("version")
    if type(version) is not int or not 0 <= version <= 0xffffffff:
        raise ValueError
    result = {"device": "Luxsin-X8", "version": version}
    for name, maximum in OPTIONAL.items():
        if name in value:
            field = value[name]
            if type(field) is not int or not 0 <= field <= maximum:
                raise ValueError
            result[name] = field
    return result


def parse_status(body):
    """Fail closed without copying any input into the public error text."""
    try:
        return _parse(body)
    except (ValueError, zlib.error, RecursionError, OverflowError):
        raise ValueError("Invalid or unsupported X8 status") from None


def main(args):
    if len(args) != 1:
        return 2
    try:
        name = args[0]
        if "://" in name or name.startswith(("//", "\\\\")):
            return 2
        path = Path(name)
        if not path.is_file() or path.is_symlink():
            return 2
        with path.open("rb") as handle:
            result = parse_status(handle.read(LIMIT + 1))
    except (OSError, ValueError):
        return 2
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
