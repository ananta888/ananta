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
    if op not in ("analyse", "picture") or request.get("gpu") not in ("qwen", "inkling", "qwen4", "basalt", "nanbeige"):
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
    if op == "picture":
        body = {key: request[key] for key in ("image", "gpu", "message", "screen", "history", "mode", "style")}
        result = hub("picture", role, body)
        if result.get("picture") is not True or not result.get("value"):
            return {
                "error": {
                    "vision_busy": "Bildmodell belegt",
                    "vision_memory": "Zu wenig Speicher",
                    "basalt_offline": "Basalt nicht verfügbar",
                }.get(result.get("error"), "Lokaler Bildchat fehlgeschlagen. Bild bleibt angehängt.")
            }
        return result
    lang = request.get("language", "deu+eng")
    if lang not in ("deu", "eng", "deu+eng"):
        raise ValueError()
    text = hub("ocr", role, {"image": image, "language": lang})
    crop = {"image": image, "gpu": request["gpu"]}
    if request.get("manual_jev") is True:
        crop["manual_jev"] = True
    scene = hub("vision", role, crop) if request.get("vision", True) else {}
    status = {
        "basalt_offline": "Keine aktive Basalt-Sitzung",
        "vision_memory": "Zu wenig freier Speicher",
        "jev_unavailable": "TypeSafe Jev nicht verfügbar",
        "vision_missing": "Modelldatei fehlt",
        "vision_start": "Start fehlgeschlagen",
        "vision_busy": "Vision belegt, bitte erneut versuchen",
    }
    runtime = {}
    if scene.get("mode") == "jev":
        runtime["runtime"] = f"TypeSafe {scene['model']} · {scene['confidence']:.0%}"
    elif scene.get("mode") == "basalt":
        runtime["runtime"] = "Qwen4 35B · Basalt (RTX)"
    elif scene.get("mode") in ("cpu", "vulkan"):
        name = {"qwen": "Qwen3-VL", "inkling": "Inkling 2 Mini", "qwen4": "Qwen4 35B", "nanbeige": "Nanbeige 4.3 3B"}[
            request["gpu"]
        ]
        runtime["runtime"] = name + (" · CPU" if scene["mode"] == "cpu" else " · Radeon")
    elif scene.get("error"):
        runtime["runtime"] = status.get(scene["error"], "Vision nicht verfügbar")
        if not text.get("value"):
            return {"error": runtime["runtime"]}
    if not text.get("value") and not scene.get("value"):
        raise ValueError("Keine sichere Zuordnung. Prüfe OCR und Vision Decision.")
    return {"text": text.get("value", "")[:4000], "surface": scene.get("value") or "unknown", **runtime}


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
