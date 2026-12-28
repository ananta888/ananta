"""Private, explicitly started Meet avatar controller. One local process per participant."""

import base64
import hashlib
import io
import json
import os
import secrets
import subprocess
import sys
import threading
import time
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STATE = Path.home() / ".local/state/ananta/trio"
ORIGIN = "https://webrtc.ananta.de"
ROLES = ("Ananta", "Luna", "Infinity")


def video(role):
    if role not in ROLES:
        raise ValueError("role")
    data = (HERE / "assets" / role / "meet.mp4").read_bytes()
    return dict(mp4=base64.b64encode(data).decode(), frames=18, sha256=hashlib.sha256(data).hexdigest(),
                repeatMode="loop", originKind="generated", classification="synthetic")


def active_room(status, role):
    room = status.get("links", {}).get(role)
    if (role not in ROLES or not status.get("signedIn") or not room
            or not any(r.get("roomId") == room for r in status["rooms"])
            or not any(c.get("roomId") == room and c.get("state") == "online" for c in status["connections"])):
        raise PermissionError("offline")
    return room


def jpeg(encoded):
    with Image.open(io.BytesIO(base64.b64decode(encoded, validate=True))) as im:
        if im.format != "JPEG" or im.size != (640, 360):
            raise ValueError("frame")
        im.verify()
    return encoded


def run(role):
    import fcntl

    if role not in ROLES:
        raise PermissionError("role")
    lock = (STATE / f"meet-video-{role}.lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    path = STATE / "meet-publisher.json"
    if path.is_symlink() or path.stat().st_mode & 0o077:
        raise PermissionError("settings")
    cfg = json.loads(path.read_text())
    sys.path[:0] = [str(ROOT), cfg["bridge"]]
    import ui_helper
    from sqlmodel import Session, create_engine

    from agent.models.meet_contract import MeetingBinding, MeetProfile
    from agent.services.meet_binding_service import MeetBindingService
    from agent.services.meet_machine_grant import MeetMachineGrantIssuer
    from agent.services.meet_turn_service import MeetTurnService
    from agent.services.project_access_authority import SqlProjectAccessAuthority
    from agent.services.source_control_access_policy import HubSourcePrincipal

    def current():
        session = ui_helper.session_info()
        if not session:
            raise PermissionError("session_expired")
        if session["sub"] != cfg["owner"]:
            raise PermissionError("owner")
        listing = ui_helper.owner_rooms()
        if not listing.get("signedIn"):
            raise ConnectionError("owner_check")
        if listing.get("links", {}).get(role) == cfg["room"]:
            states = {c["state"] for c in listing["connections"] if c["roomId"] == cfg["room"]}
            if "online" not in states and states.intersection({"offline", "starting"}):
                raise ConnectionError("heartbeat")
        found = active_room(listing, role)
        if found != cfg["room"] or role not in cfg["roles"]:
            raise PermissionError("room")
        return found

    room = current()
    tenant, project = cfg["tenant"], cfg["project"]
    engine = create_engine("sqlite:///" + str(STATE / "hub/data/trio.db"))
    access = SqlProjectAccessAuthority(session_factory=lambda: Session(engine))
    principal = HubSourcePrincipal(cfg["principal"], tenant, project, frozenset())

    class BoundRoom:
        def get(self, tenant_id, project_id, task):
            if (tenant_id, project_id, task) != (tenant, project, "") or current() != room:
                raise PermissionError("scope")
            return MeetingBinding(revision=1, room_id=room)

    binding = MeetBindingService(MeetProfile(ORIGIN), BoundRoom(), access, None)
    issuer = MeetMachineGrantIssuer(cfg["issuer"], cfg["key"], key_id=cfg["kid"])
    service = MeetTurnService(binding, None, None, [(tenant, project)], grant_issuer=issuer)
    identity = {key: secrets.token_hex(16) for key in ("task_id", "session_id", "runtime_id", "lease_id")}
    caps = ["avatar.publish"]
    if cfg.get("screen") is True:
        caps.append("screen.publish")

    if cfg.get("speech") is True:
        caps.append("speech.publish")
    if role == "Ananta" and cfg.get("welcome") is True:
        caps.append("chat.send")

    if role=="Ananta" and cfg.get("microphone") is True:
        caps.append("audio.receive")

    def grant():
        return service.companion_grant(principal, project, caps, identity)["grant"]

    initial = grant()
    clip = video(role)
    child = subprocess.Popen(["node", str(HERE / "meet_participant.cjs")], stdin=subprocess.PIPE, text=True,
                             env={**os.environ, "NODE_PATH": cfg["modules"]})
    mutex = threading.Lock()
    done = threading.Event()

    def send(**item):
        with mutex:
            child.stdin.write(json.dumps(item) + "\n")
            child.stdin.flush()

    def consume():
        try:
            for line in os.fdopen(os.dup(sys.stdin.fileno()), "rb"):
                item = json.loads(line)
                if item == {"op": "stop"}:
                    break
                if item == {"op": "clear"}:
                    send(op="clear")
                elif cfg.get("screen") is True and item.get("op") == "frame" and len(line) < 400000:
                    send(op="frame", jpeg=jpeg(item["jpeg"]), background=item.get("background") is True)
                elif item.get("op") == "scene":
                    model = item.get("model")
                    zone = item.get("zone")
                    if model in ("", "cube", "sphere", "torus", "pyramid", "atom", "dna") and zone in (
                            "stay", "top-left", "top-right", "bottom-left", "bottom-right"):
                        send(op="scene", model=model, zone=zone, together=item.get("together") is True,
                             guest=item.get("guest") if item.get("guest") in ROLES else "", angle=int(item["angle"]) % 360,
                             zoom=max(60, min(140, int(item["zoom"]))))
                elif item.get("op")=="micDone" and item.get("result") in ("ready","fail","retry","busy"):
                    send(op="micDone", token=item["token"], result=item["result"])
                elif item.get("op") == "silence":
                    send(op="silence")
                elif cfg.get("speech") is True and item.get("op") == "speech" and len(line)<2300000:
                    audio = base64.b64decode(item["pcm"], validate=True)
                    if 0 < len(audio) <= 1653750 and len(audio) % 2 == 0:
                        speaker = item.get("speaker",role)
                        if speaker in ROLES:
                            send(op="speech", token=item.get("token"), pcm=item["pcm"], speaker=speaker, words=str(item.get("words",""))[:470])
        finally:
            done.set()

    try:
        send(op="start", room=room, grant=initial, session=identity["session_id"], clip=clip, role=role,
             screen="screen.publish" in caps, speech="speech.publish" in caps, welcome="chat.send" in caps,
             receive="audio.receive" in caps)
        threading.Thread(target=consume, daemon=True).start()
        renewal = time.monotonic() + 210
        check = time.monotonic() + 12
        while not done.wait(0.5) and child.poll() is None:
            if time.monotonic() >= check:
                current()
                binding.require_write_access(principal, project)
                send(op="authorized")
                check = time.monotonic() + 12
            if time.monotonic() >= renewal:
                send(op="renew", grant=grant())
                renewal = time.monotonic() + 210
    finally:
        if child.poll() is None:
            child.stdin.close()
            try:
                child.wait(5)
            except subprocess.TimeoutExpired:
                child.terminate()


if __name__ == "__main__":
    os.umask(0o077)
    try:
        run(sys.argv[1])
    except Exception as exc:
        reason = "session_expired" if isinstance(exc, PermissionError) and str(exc) == "session_expired" else type(exc).__name__
        print(json.dumps({"state": "unavailable", "reason": reason}), flush=True)
        sys.exit(1)
