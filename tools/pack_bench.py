"""Bundle only the imported-free offline module, with no network client."""
from base64 import b64encode
from pathlib import Path
project = Path(__file__).resolve().parents[1]
source = (project / 'tools/bench.html').read_text(encoding='utf-8')
wasm = (project / 'build/bench.wasm').read_bytes()
if source.count('__MODULE__') != 1 or not wasm.startswith(b'\0asm\x01\0\0\0'):
    raise ValueError('Bad module or template')
doc=source.replace('__MODULE__',b64encode(wasm).decode('ascii')).encode('utf-8')
for name in ['build/X8-Firmware-Lab-v0.6.0.html','android/assets/simulator.html']:
    (project/name).write_bytes(doc)
