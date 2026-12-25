"""One request at a time. No execution of instructions from the model or page."""

import base64
import io
import json
import struct

ROLES = ("ananta", "luna", "infinity")
DEVICES = ("screen", "mouse", "keyboard")


def handle(request, hub, desktop):
    if not isinstance(request, dict) or request.get("role") not in ROLES:
        raise ValueError("Unbekannte Schlange")
    role = request["role"]
    op = request.get("op")
    if op in DEVICES:
        if set(request) != {"op", "role"}:
            raise ValueError("Keine Eingabedaten aus dem Browser erlaubt")
        # No coordinates or text may be supplied by a caller.
        return desktop(op, role)
    if op == "status":
        return {"value": "Verbunden"}
    if op == "chat":
        body = {key: request[key] for key in ("message", "history", "mode", "screen", "style") if key in request}
        return hub(op, role, body)
    if op != "analyse" or request.get("gpu") not in ("qwen", "inkling"):
        raise ValueError("Unbekannte Aktion")
    from PIL import Image

    prefix = "data:image/png;base64,"
    image = request["image"]
    if not image.startswith(prefix):
        raise ValueError("PNG erwartet")
    with Image.open(io.BytesIO(base64.b64decode(image[len(prefix) :], validate=True))) as im:
        if im.format != "PNG" or im.width > 960 or im.height > 640:
            raise ValueError("Ausschnitt zu groß")
        im.verify()
    lang = request.get("language", "deu+eng")
    if lang not in ("deu", "eng", "deu+eng"):
        raise ValueError()
    text = hub("ocr", role, {"image": image, "language": lang})
    scene = hub("vision", role, {"image": image, "gpu": request["gpu"]}) if request.get("vision", True) else {}
    if not text.get("value") and not scene.get("value"):
        raise ValueError("Keine sichere Zuordnung. Prüfe OCR und Vision Decision.")
    return {"text": text.get("value", "")[:4000], "surface": scene.get("value") or "unknown"}


class Grants:
    def __init__(self):
        self.rights = {role: set() for role in ROLES}

    def change(self, role, action):
        if role == "all" and action in ("lock", "toggle"):
            enabled = action == "toggle" and not any(self.rights.values())
            for key in ROLES:
                self.rights[key] = set(DEVICES) if enabled else set()
        elif role in ROLES and action == "toggle":
            self.rights[role] = set() if self.rights[role] else set(DEVICES)
        elif role in ROLES and action in DEVICES:
            self.rights[role].symmetric_difference_update({action})
        else:
            raise ValueError()
        return {key: sorted(value) for key, value in self.rights.items()}

    def permits(self, role, action):
        return action in self.rights.get(role, ())


def receive(source):
    head = source.read(4)
    if len(head) != 4:
        return None
    size = struct.unpack("=I", head)[0]
    if not 0 < size <= 4_000_000:
        return None
    return json.loads(source.read(size))


def transmit(target, answer):
    raw = json.dumps(answer, ensure_ascii=False).encode()
    if len(raw) > 980000:
        raw = b'{"error":"Bitte kleineren Bereich auswaehlen."}'
    target.write(struct.pack("=I", len(raw)) + raw)
    target.flush()
