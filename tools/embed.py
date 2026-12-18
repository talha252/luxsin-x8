"""Embed the locally compiled policy in a single file for offline testing."""
from base64 import b64encode
from pathlib import Path

project = Path(__file__).resolve().parents[1]
template = (project / "tools/console.template.html").read_text(encoding="utf-8")
module = (project / "build/console.wasm").read_bytes()
if not module.startswith(b"\x00asm\x01\x00\x00\x00") or template.count("__WASM_BASE64__") != 1:
    raise ValueError("Unexpected WebAssembly module or template")
rendered = template.replace("__WASM_BASE64__", b64encode(module).decode("ascii"))
(project / "build/X8-Recovery-Lab.html").write_text(rendered, encoding="utf-8")
