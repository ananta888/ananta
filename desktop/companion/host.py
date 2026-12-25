"""Firefox Native Messaging. Credentials stay in the local profile."""

import json
import subprocess
import sys
import threading
import urllib.request
from pathlib import Path

from core import Grants, handle, receive, transmit
from desktop_link import exchange


def hub(op, role, body):
    if sys.platform == "win32":
        payload = json.dumps({"op": op, "role": role, "body": body}).encode()
        response = subprocess.run(
            ["wsl.exe", "-d", "Ubuntu", "--cd", "~", "--exec", "python3", ".local/state/ananta/trio/bridge.py"],
            input=payload,
            capture_output=True,
            timeout=280 if op == "picture" else 240 if op == "vision" else 125,
            check=True,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        return json.loads(response.stdout)
    tokenfile = Path.home() / ".local/state/ananta/trio/user-token"
    if tokenfile.stat().st_mode & 0o077:
        raise PermissionError()
    token = tokenfile.read_text().strip()
    path = "/api/chat/trio/" + role
    if op == "picture":
        path += "/picture"
    elif op == "ocr":
        path += "/ocr"
    elif op == "vision":
        path = "/v1/vision/decision"
        body = {"task": "screen-region-v1", "images": [body["image"]], "local_only": True}
    req = urllib.request.Request(
        "http://127.0.0.1:5000" + path,
        data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"},
    )

    class LocalOnly(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args, **kwargs):
            return None

    try:
        with urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalOnly()).open(req, timeout=90) as res:
            data = json.load(res)["data"]
        if op == "picture":
            return {"value": data["reply"], "picture": data.get("picture") is True, "mode": "local"}
        if op == "vision":
            field = data["fields"]["surface"]
            return {"value": field["value"] if field.get("hub_action") in ("confirm", "act") else ""}
        return {"value": data["text" if op == "ocr" else "reply"]}
    except (OSError, KeyError):
        return {"error": "Hub nicht verfügbar"}


class Session:
    def __init__(self):
        self.grants = Grants()
        self.lock = threading.RLock()
        self.speech = None
        self.active = None

    def send(self, data):
        with self.lock:
            transmit(sys.stdout.buffer, data)

    def change(self, role, action):
        with self.lock:
            rights = self.grants.change(role, action)
            if self.active:
                proc, who, op = self.active
                if not self.grants.permits(who, op):
                    self.active = None
                    proc.kill()
            self.send({"rights": rights})

    def desktop(self, op, role):
        with self.lock:
            if self.active or not self.grants.permits(role, op):
                raise PermissionError()
            proc = subprocess.Popen(
                [sys.executable, "-I", str(Path(__file__).with_name("devices.py")), op, role],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            self.active = (proc, role, op)
        try:
            output = proc.communicate(timeout=90)[0]
            with self.lock:
                if not self.active or self.active[0] != proc:
                    raise PermissionError()
                return json.loads(output)
        finally:
            with self.lock:
                if self.active and self.active[0] == proc:
                    self.active = None
                if proc.poll() is None:
                    proc.kill()

    def voice(self, msg):
        if sys.platform != "win32":
            return {"error": "Lokale Stimme ist nur unter Windows eingerichtet."}
        with self.lock:
            if self.speech:
                return {"error": "Sprachfenster bereits offen."}
            proc = subprocess.Popen(
                [sys.executable, "-I", str(Path(__file__).with_name("voice.py"))],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                creationflags=subprocess.CREATE_NO_WINDOW,
            )
            self.speech = proc
        try:
            raw = proc.communicate(json.dumps(msg).encode(), timeout=300)[0]
            return json.loads(raw)
        finally:
            with self.lock:
                if proc.poll() is None:
                    proc.kill()
                self.speech = None

    def process(self, msg):
        key = msg.pop("id", None)
        try:
            if msg.get("op") in ("analyse", "picture") and not self.grants.permits(msg.get("role"), "screen"):
                raise PermissionError()
            if msg.get("op") == "desktop":
                answer = exchange(msg)
            else:
                answer = self.voice(msg) if msg.get("op") in ("record", "speak") else handle(msg, hub, self.desktop)
        except PermissionError:
            answer = {"error": "Gesperrt oder abgebrochen."}
        except Exception:
            answer = {"error": "Aktion nicht verfügbar. Lokalen Hub prüfen."}
        self.send(dict(answer, id=key))


def hotkey(session):
    import ctypes as c
    from ctypes import wintypes as w

    u = c.windll.user32
    if not u.RegisterHotKey(None, 1, 0x4003, ord("Y")):
        return
    session.send({"hotkey": True})
    message = w.MSG()
    while u.GetMessageW(c.byref(message), None, 0, 0) > 0:
        if message.message == 0x312:
            session.change("all", "toggle")


def run():
    session = Session()
    session.change("all", "lock")
    if sys.platform == "win32":
        threading.Thread(target=hotkey, args=(session,), daemon=True).start()
    try:
        while True:
            msg = receive(sys.stdin.buffer)
            if not msg:
                break
            if msg.get("op") == "grant":
                session.change(msg["role"], msg["action"])
            else:
                threading.Thread(target=session.process, args=(msg,), daemon=True).start()
    finally:
        if session.speech:
            session.speech.kill()
        if session.active:
            session.active[0].kill()


if __name__ == "__main__":
    if sys.platform == "win32":
        import msvcrt
        import os

        for stream in (sys.stdin, sys.stdout):
            msvcrt.setmode(stream.fileno(), os.O_BINARY)
    run()
