#!/usr/bin/env python3
import hashlib, json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
m=json.loads((ROOT/"manifest.json").read_text(encoding="utf-8"))
parts=[]
for c in m["components"]:
    b=(ROOT/c["file"]).read_bytes()
    assert len(b)==c["size_bytes"], f"size mismatch: {c['file']}"
    assert hashlib.sha256(b).hexdigest()==c["sha256"], f"hash mismatch: {c['file']}"
    parts.append(b)
assembled=b"".join(parts)
assert len(assembled)==m["output"]["size_bytes"]
assert hashlib.sha256(assembled).hexdigest()==m["output"]["sha256"]
text=assembled.decode("utf-8")
for marker in ["KEY V45.3: SEMANTIC CLIENT NEEDS EXTRACTION", "KEY V45.4: SEMANTIC NEEDS → CLIENT CARD INTEGRATION"]:
    assert text.count(marker)==1, f"required marker must appear once: {marker}"
for marker in ["KEY OS V44 — free-form voice/text activity", "KEY V45.1: SEMANTIC OBJECT LINK", "KEY V45.2: SEMANTIC OBJECTION EXTRACTION", "KEY V45.5: SEMANTIC REQUIREMENT CHANGE HISTORY", "KEY V45.6: AGENT DECISIONS ON REQUIREMENT CHANGES"]:
    assert marker not in text, f"deferred marker must not appear in active build: {marker}"
assert "export default KlyuchCRMPrototype" in text
assert "KEYPrototypeRepositoryV459" in text
assert "key_os_prototype:v1:" in text
assert text.count("window.KEYEconomicEngineScreen = KEYEconomicEngineScreen") == 1
# The result sheet must use the shared controller, not instantiate browser recognition directly.
assert "window.KEYVoiceInput" in text
assert text.count("new Recognition()") == 1, "only the shared voice controller should instantiate browser speech recognition"
assert "new SpeechRecognition()" not in text, "event-result sheet must not instantiate a duplicate recognizer"
assert len([c for c in m["components"] if c["category"]=="semantic"])==2
print(f"{m['release_version']} assembly integrity: PASS")
