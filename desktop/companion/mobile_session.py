"""Private, foreground phone pairing. No remote API can grant permissions."""

import asyncio
import base64
import binascii
import hmac
import io
import secrets
import threading
import time
import wave
from pathlib import Path

from flask import Flask, Response, abort, request, send_from_directory

if __package__:
    from .core import ROLES, Grants
    from .voice import recognize, synthesize
else:
    from core import ROLES, Grants
    from voice import recognize, synthesize


class Pair:
    def __init__(self, address, phone, clock=time.monotonic):
        self.address, self.phone, self.clock = address, phone, clock
        self.lock = threading.RLock()
        self.pin = secrets.token_urlsafe(32)
        self.token = None
        self.until = clock() + 300
        self.grants = Grants()
        self.last = 0
        self.frames = {}
        self.last_frame = -1
        self.busy = False

    def stop(self):
        with self.lock:
            self.until = 0
            self.pin = self.token = None
            self.grants.change("all", "lock")
            self.frames.clear()

    def change(self, role, action):
        with self.lock:
            if self.token and self.clock() < self.until:
                self.grants.change(role, action)
                self.frames.clear()

    def valid(self, token):
        return bool(
            self.token and self.clock() < self.until and hmac.compare_digest(token.encode(), self.token.encode())
        )


def capture():
    from PIL import ImageGrab

    with ImageGrab.grab() as shot:
        w, h = shot.size
        shot.thumbnail((1440, 960))
        data = io.BytesIO()
        shot.convert("RGB").save(data, format="JPEG", quality=75)
        return w, h, data.getvalue()


def app_for(session, perform, chat, grab=capture):
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 2100000
    folder = Path(__file__).parent / "mobile"

    @app.before_request
    def guard():
        if request.path != "/voice" and (request.content_length or 0) > 24576:
            abort(413)
        if request.remote_addr != "127.0.0.1" or request.headers.get("X-Forwarded-For") != session.phone:
            abort(403)
        if (
            request.headers.get("X-Forwarded-Host") != session.address
            or request.headers.get("X-Forwarded-Proto") != "http"
        ):
            abort(403)
        if request.method == "POST" and (
            request.headers.get("Origin") != "http://" + session.address or not request.is_json
        ):
            abort(403)

    @app.after_request
    def headers(r):
        r.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Referrer-Policy": "no-referrer",
                "Content-Security-Policy": "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
            }
        )
        return r

    @app.get("/")
    @app.get("/<filename>")
    def static_file(filename="index.html"):
        if filename not in {"index.html", "mobile.js", "mobile.css", *(r + ".png" for r in ROLES)}:
            abort(404)
        return send_from_directory(folder, filename)

    @app.post("/voice")
    def phone_voice():
        auth = request.headers.get("Authorization", "").removeprefix("Bearer ")
        with session.lock:
            if not session.valid(auth):
                abort(401)
            if session.busy:
                abort(429)
            session.busy = True
        try:
            data = request.get_json()
            if not isinstance(data, dict) or data.get("role") not in ROLES:
                abort(400)
            if data.get("op") == "read":
                text = data.get("text")
                if not isinstance(text, str) or not text.strip() or len(text) > 4000:
                    abort(400)
                audio = asyncio.run(synthesize(data["role"], text))
                if not session.valid(auth):
                    abort(401)
                return Response(audio, mimetype="audio/wav")
            if data.get("op") != "dictate" or not isinstance(data.get("pcm"), str):
                abort(400)
            try:
                pcm = base64.b64decode(data["pcm"], validate=True)
            except (ValueError, binascii.Error):
                abort(400)
            if len(pcm) % 2 or not 8000 <= len(pcm) <= 45 * 32000:
                abort(400)
            buf = io.BytesIO()
            with wave.open(buf, "wb") as file:
                file.setparams((1, 2, 16000, 0, "NONE", ""))
                file.writeframes(pcm)
            result = recognize(buf.getvalue(), threading.Event())
            if not session.valid(auth):
                abort(401)
            return {"text": result[:2000]}
        finally:
            session.busy = False

    @app.post("/api")
    def api():
        data = request.get_json()
        if not isinstance(data, dict):
            abort(400)
        op = data.get("op")
        role = data.get("role")
        auth = request.headers.get("Authorization", "").removeprefix("Bearer ")
        with session.lock:
            now = session.clock()
            if now >= session.until:
                abort(401)
            if op == "pair":
                if not session.pin or not hmac.compare_digest(session.pin.encode(), auth.encode()):
                    abort(401)
                session.pin = None
                session.token = secrets.token_urlsafe(32)
                session.until = now + 8 * 3600
                session.last = now
                return {"token": session.token}
            if not session.valid(auth):
                abort(401)
            session.last = now
            if op == "stop":
                session.stop()
                return {"ok": True}
            if role not in ROLES:
                abort(400)
            permits = session.grants.rights[role]
            if op == "state":
                return {"rights": sorted(permits)}
            if op == "chat":
                message = data.get("message")
                if not isinstance(message, str) or not 1 <= len(message) <= 2000:
                    abort(400)
                if session.busy:
                    abort(429)
                session.busy = True
            else:
                if "screen" not in permits:
                    abort(403)
                if op == "frame":
                    if now - session.last_frame < 0.35:
                        abort(429)
                    session.last_frame = now
                    w, h, content = grab()
                    stamp = secrets.token_hex(12)
                    session.frames[role] = (stamp, w, h, now)
                    return Response(content, mimetype="image/jpeg", headers={"X-Frame": stamp})
                stamp, w, h, when = session.frames.get(role, (None, 0, 0, 0))
                if not stamp or stamp != data.get("frame") or now - when > 5:
                    abort(409)
                if op == "mouse" and "mouse" in permits:
                    x, y = data.get("x"), data.get("y")
                    if not all(type(v) in (float, int) and 0 <= v <= 1 for v in (x, y)):
                        abort(400)
                    session.frames.pop(role)
                    perform("mouse", (round(x * (w - 1)), round(y * (h - 1)), 0, 0), "")
                elif op == "keyboard" and "keyboard" in permits:
                    text = data.get("text")
                    if not isinstance(text, str) or not 1 <= len(text) <= 240 or not text.isprintable():
                        abort(400)
                    session.frames.pop(role)
                    perform("keyboard", (0, 0, 0, 0), text)
                else:
                    abort(403)
                return {"ok": True}
        try:
            result = chat("chat", role, {"message": message, "history": data.get("history", []), "style": "brief"})
            if not session.valid(auth):
                abort(401)
            if not result.get("value"):
                abort(503)
            return {"reply": result["value"][:4000]}
        finally:
            session.busy = False

    return app
