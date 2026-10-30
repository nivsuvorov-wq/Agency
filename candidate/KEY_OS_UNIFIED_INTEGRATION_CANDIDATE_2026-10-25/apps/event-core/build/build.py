#!/usr/bin/env python3
"""Reproducible builder for KEY OS V46.8 cloud-voice candidate."""
from pathlib import Path
import hashlib, json, sys
ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
parts = []
for item in manifest["components"]:
    path = ROOT / item["file"]
    if not path.exists():
        print(f"ERROR: missing component {item['file']}", file=sys.stderr); sys.exit(1)
    raw = path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    if len(raw) != item["size_bytes"] or digest != item["sha256"]:
        print(f"ERROR: integrity mismatch for {item['file']}", file=sys.stderr); sys.exit(1)
    parts.append(raw)
content = b"".join(parts)
out = ROOT / "release" / manifest["output"]["file"]
out.parent.mkdir(parents=True, exist_ok=True)
out.write_bytes(content)
digest = hashlib.sha256(content).hexdigest()
if len(content) != manifest["output"]["size_bytes"] or digest != manifest["output"]["sha256"]:
    print("ERROR: assembled release does not match the audited artifact", file=sys.stderr); sys.exit(1)
print("Output:", out)
print("Bytes:", len(content))
print("SHA256:", digest)
print("Component integrity: PASS")
print("Release integrity: PASS")
