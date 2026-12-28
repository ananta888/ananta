"""Single request over WSL stdin. Credentials stay in the local Ubuntu profile."""

import fcntl
import json
import pathlib
import subprocess
import sys

import requests


def call():
    req = json.loads(sys.stdin.buffer.read(9000000).decode("utf-8-sig"))
    role = req["role"]
    if role not in ("infinity", "ananta", "luna"):
        raise ValueError()
    body = req["body"]
    if req["op"] == "brain_chat":
        from brain_chat import handle

        return {"value": handle(role, body)}
    local_live = req["op"] == "vision" and body.get("local_live") is True
    live = req["op"] == "vision" and body.get("live_jev") is True
    jev = live or (req["op"] == "vision" and body.get("manual_jev") is True)
    if local_live and (jev or body.get("gpu") not in ("qwen", "inkling", "qwen4", "nanbeige")):
        raise ValueError()
    if req["op"] == "navigate":
        from navigation import decide

        return decide(role, body)
    path = "/api/chat/trio/" + role
    if req["op"] == "ocr":
        path += "/ocr"
    elif req["op"] in ("vision", "picture"):
        gpu = body.get("gpu", "qwen")
        if gpu not in ("qwen", "inkling", "qwen4", "basalt", "nanbeige"):
            raise ValueError()
        if req["op"] == "picture":
            path += "/picture"
        else:
            path = "/v1/vision/decision"
            body = {"task": "screen-region-v1", "images": [body["image"]], "local_only": not jev}
            if local_live:
                body.update(task="trio-live-v1")
                motion = req["body"].get("motion", "still")
                anchor = req["body"].get("anchor", "unknown")
                if motion not in ("play", "follow", "predict", "lurk", "still") or anchor not in (
                    "unknown", "top_left", "top_right", "bottom_left", "bottom_right"
                ):
                    raise ValueError()
                body["text"] = f"Mascot mode: {motion}. Pointer target quadrant: {anchor}."
            if jev:
                body.update(runner="jev", manual_cloud=not live, live_cloud=live)
                if live:
                    body.update(motion=req["body"].get("motion", "play"), anchor=req["body"].get("anchor", "unknown"))
    elif req["op"] != "chat":
        raise ValueError()
    hub = "http://127.0.0.1:5000"
    profile = pathlib.Path.home() / ".local/state/ananta/trio"
    with requests.Session() as session:
        session.trust_env = False
        personal = profile / "user-token"
        cache = profile / "session"
        import time

        if personal.exists():
            token = personal.read_text().strip()
        elif cache.exists() and time.time() - cache.stat().st_mtime < 240:
            token = cache.read_text()
        else:
            credentials = (profile / "hub/secrets/admin-password").read_text().strip()
            login = session.post(
                hub + "/login",
                json={"username": "admin", "password": credentials},
                timeout=8,
                allow_redirects=False,
            )
            login.raise_for_status()
            data = login.json()["data"]
            token = data.get("access_token") or data["token"]
            cache.write_text(token)
            cache.chmod(0o600)
        starter = profile / "vision-start"

        def send():
            return session.post(
                hub + path,
                json=body,
                headers={"Authorization": "Bearer " + token},
                timeout=195 if req["op"] in ("picture", "vision") else 60,
                allow_redirects=False,
            )

        if jev:
            res = send()
            if res.status_code != 200:
                return {"error": "jev_unavailable"}
            runtime = {"mode": "jev"}
        elif req["op"] in ("picture", "vision") and gpu == "basalt":
            if req["op"] == "vision":
                path += "/basalt"
            res = send()
            if res.status_code != 200:
                return {"error": "basalt_offline"}
            runtime = {"model": "qwen4-basalt", "mode": "basalt"}
        elif req["op"] in ("vision", "picture"):
            if not starter.is_file():
                raise ValueError("local GPU service missing")
            with (profile / "vision.lock").open("a") as lock:
                try:
                    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError:
                    return {"error": "vision_busy"}
                started = subprocess.run([str(starter), gpu], stdout=subprocess.DEVNULL, timeout=70)
                if started.returncode:
                    return {
                        "error": {42: "vision_memory", 43: "vision_missing"}.get(started.returncode, "vision_start")
                    }
                state = session.get("http://127.0.0.1:8096/health", timeout=3, allow_redirects=False).json()
                if state.get("gpu") != gpu or state.get("mode") not in ("cpu", "vulkan"):
                    return {"error": "vision_start"}
                runtime = {"model": gpu, "mode": state["mode"]}
                if state.get("expert_cache_mib"):
                    runtime["expert_cache_mib"] = state["expert_cache_mib"]
                res = send()
        else:
            res = send()
        if res.status_code != 200:
            return {"error": str(res.status_code)}
        result = res.json()
        data = result.get("data", result)
        if req["op"] == "picture":
            if data.get("picture") is not True:
                return {"error": "local_image_unavailable"}
            return {"value": data["reply"], "picture": True, **runtime}
        if req["op"] == "vision":
            if jev:
                source = data.get("provenance", {})
                if source.get("provider") != "jev":
                    return {"error": "jev_unavailable"}
                runtime.update(model=source["model"], confidence=data["fields"]["surface"]["confidence"])
                if live:
                    runtime.update({key: data[key] for key in ("space", "help", "input_tokens", "output_tokens")})
            elif gpu == "basalt":
                source = data.get("provenance", {})
                if source.get("provider") != "basalt" or source.get("model") != "qwen4-basalt":
                    return {"error": "basalt_offline"}
            field = data.get("fields", {}).get("surface", {})
            if local_live:
                runtime["confidence"] = field.get("probability") or 0
                for name, fallback in (("space", "stay"), ("help", "quiet")):
                    item = data.get("fields", {}).get(name, {})
                    runtime[name] = (
                        item["value"] if item.get("hub_action") == "confirm" and (item.get("probability") or 0) >= 0.6
                        else fallback
                    )
            if field.get("hub_action") in ("confirm", "act"):
                return {"value": field.get("value"), **runtime}
            return {"value": "", **runtime}
        if req["op"] == "ocr":
            return {
                "value": data["text"],
                "truncated": data["truncated"],
                "words": data.get("words", []),
                "attempts": data.get("attempts", []),
            }
        return {"value": data["reply"]}


if __name__ == "__main__":
    import os

    os.umask(0o077)
    try:
        print(json.dumps(call(), ensure_ascii=True))
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError, requests.RequestException):
        print('{"error":"offline"}')
