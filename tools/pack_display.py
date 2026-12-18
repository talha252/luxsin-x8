"""Bundle a freestanding display test with its offline user interface."""
from base64 import b64encode
from pathlib import Path

root = Path(__file__).resolve().parents[1]
template = (root / "tools/display_lab.html").read_bytes()
wasm = (root / "build/display.wasm").read_bytes()
if template.count(b"__MODULE__") != 1 or not wasm.startswith(b"\0asm\x01\0\0\0"):
    raise ValueError("Unexpected display template or WebAssembly header")
(root / "X8-Display-Lab-v0.8.0.html").write_bytes(
    template.replace(b"__MODULE__", b64encode(wasm))
)
