"""Check one hand-transcribed X8 exterior record offline and print JSON.

Usage: python3 -B tools/board_record.py record.json
Minimum record using the owner's reported model and firmware:
{"about":{"model":"X8","controller_version":"1.0.31.0"}}

Use only the values visible on About or the rear label. Never send photos,
identifiers, addresses or notes. About also accepts dsp_version, hardware_revision
and pcb_revision. An optional rear object accepts model, hardware_revision,
pcb_revision and revision. Use revision for a generic rear revision mark. Copy
only the short code after a revision heading. Leave optional strings empty or
omit them if absent. Do not guess a board number from the model or firmware.

All values are strings. This narrow format accepts X8, controller 1.0.N.0,
three-digit or dotted DSP versions, and short letter or numeric revision codes.
Exit 2 means the input is unsupported. No file is written or device contacted.
"""
import json
from pathlib import Path
import re
import sys


LIMIT = 2048
OWNER_REPORT = "1.0.31.0"
MODEL = re.compile(r"X8")
CONTROLLER = re.compile(r"1\.0\.(?:0|[1-9][0-9]{0,2})\.0")
DSP = re.compile(r"[vV]?(?:[0-9]{3}|[0-9]{1,2}\.[0-9]{1,2}(?:\.[0-9]{1,3})?)")
REVISION = re.compile(r"(?![Xx][0-9])(?:[A-Za-z]|[A-Za-z]?[0-9]{1,2}(?:\.[0-9]{1,2})?)")
COMMON = {"model": MODEL, "hardware_revision": REVISION, "pcb_revision": REVISION}
ABOUT = dict(COMMON, controller_version=CONTROLLER, dsp_version=DSP)
REAR = dict(COMMON, revision=REVISION)


def _unique(items):
    result = dict(items)
    if len(result) != len(items):
        raise ValueError
    return result


def _fields(section, schema):
    if not isinstance(section, dict) or section.keys() - schema.keys():
        raise ValueError
    result = {}
    for key, value in section.items():
        if not isinstance(value, str):
            raise ValueError
        if value == "":
            continue
        if not schema[key].fullmatch(value):
            raise ValueError
        result[key] = value
    return result


def _compare(left, right):
    if not left and not right:
        return "not_reported"
    if not left or not right:
        return "single_source"
    return "match" if left == right else "conflict"


def parse_record(body):
    """Keep only validated fields. Even two matching labels are observations."""
    try:
        if not isinstance(body, bytes) or not 0 < len(body) <= LIMIT:
            raise ValueError
        raw = json.loads(body.decode("utf-8"), object_pairs_hook=_unique)
        if not isinstance(raw, dict) or raw.keys() - {"about", "rear"}:
            raise ValueError
        about = _fields(raw.get("about"), ABOUT)
        rear = _fields(raw.get("rear", {}), REAR)
        if "model" not in about or "controller_version" not in about:
            raise ValueError
    except (ValueError, RecursionError, OverflowError):
        raise ValueError("Invalid or unsupported X8 record") from None

    observed = {"about": about}
    if rear:
        observed["rear"] = rear
    # Compare the same headings only. A generic rear revision may refer to
    # the enclosure, and a PCB revision need not equal a hardware revision.
    checks = {k: _compare(about.get(k), rear.get(k)) for k in COMMON}
    checks["controller_vs_owner_report"] = (
        "match" if about["controller_version"] == OWNER_REPORT else "different"
    )
    return {
        "observed": observed,
        "checks": checks,
        "verification": {key: "unverified" for key in (
            "board_identity", "controller_variant", "ram_boot", "hardware_mute",
            "independent_recovery"
        )},
    }


def main(args):
    if len(args) != 1:
        return 2
    try:
        name = args[0]
        if "://" in name or name.startswith(("//", "\\\\")):
            return 2
        path = Path(name)
        if path.is_symlink() or not path.is_file():
            return 2
        with path.open("rb") as source:
            record = parse_record(source.read(LIMIT + 1))
    except (OSError, ValueError):
        return 2
    print(json.dumps(record, sort_keys=True, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
