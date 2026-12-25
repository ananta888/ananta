"""Small JSON messages on the running desktop's local, user-scoped Windows pipe."""

import json
import os
import re
import struct
import threading
import time
from pathlib import Path

_lock = threading.Lock()


def exchange(msg):
    if os.name != "nt":
        return {"offlineDesktop": True}
    allowed = {"role", "action", "enabled", "index", "value", "generation", "question", "reply"}
    raw = json.dumps({k: v for k, v in msg.items() if k in allowed}, ensure_ascii=False).encode()
    if len(raw) > 64000 or msg.get("action") not in {"link", "state", "turn", "patch"}:
        raise ValueError()
    with _lock:
        try:
            name = (Path(os.environ["LOCALAPPDATA"]) / "AnantaTrio/browser.pipe").read_text(encoding="ascii")
            if not re.fullmatch("AnantaTrio-[0-9a-f]{32}", name):
                raise ValueError()
            for attempt in range(6):
                try:
                    pipe = open("\\\\.\\pipe\\" + name, "r+b", buffering=0)
                    break
                except OSError:
                    if attempt == 5:
                        raise
                    time.sleep(0.025)
            with pipe:
                if pipe.write(struct.pack("<I", len(raw)) + raw) != len(raw) + 4:
                    raise OSError()
                size = struct.unpack("<I", pipe.read(4))[0]
                if not 0 < size <= 900000:
                    raise ValueError()
                response = bytearray()
                while len(response) < size:
                    chunk = pipe.read(size - len(response))
                    if not chunk:
                        raise OSError()
                    response.extend(chunk)
                return json.loads(response)
        except (OSError, ValueError, struct.error):
            return {"offlineDesktop": True}
