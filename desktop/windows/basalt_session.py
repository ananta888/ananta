"""Optional supervised Basalt window inside the existing Dockweave 8k acceptance stage."""

import json
import os
import signal
import socket
import sys
import time
from pathlib import Path

from agent.services import basalt_vision as adapter


def answer(machine, lease, request, timeout):
    from desktop.windows.picture_payload import chat_payload

    picture = request.get("op") == "picture"
    message = chat_payload(request["payload"], basalt=True) if picture else adapter.make_request(request)
    lease.guard()
    health = machine.post("/health", None, timeout=3)
    if not (
        health["status"] == "ok"
        and health["service"] == "basalt"
        and health["model"] == adapter.MODEL
        and all(health[k] is True for k in ("loaded", "images", "api_key"))
    ):
        return {}
    lease.guard()
    response = machine.post("/v1/chat/completions", message, timeout=timeout)
    lease.guard()
    if picture:
        if response.get("model") != adapter.MODEL:
            return {}
        return {"choices": [{"message": {"content": response["choices"][0]["message"]["content"]}}]}
    return adapter.translate(response, request["abstain"])


def serve(machine, lease, seconds, *, once=False):
    path = adapter.SESSION
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    end = time.monotonic() + seconds
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as server:
        server.bind(str(path))
        try:
            path.chmod(0o600)
            server.listen(1)
            server.settimeout(1)
            print("Ananta · Basalt bereit", flush=True)
            while end - time.monotonic() > 5:
                lease.guard()
                try:
                    conn, _ = server.accept()
                except TimeoutError:
                    continue
                with conn:
                    conn.settimeout(3)
                    try:
                        request = json.loads(adapter.read_frame(conn, 12_000_000))
                        result = answer(machine, lease, request, max(1, min(50, end - time.monotonic() - 3)))
                        adapter.send_frame(conn, json.dumps(result).encode())
                        if once:
                            return
                    except (OSError, ValueError, TypeError, KeyError, AttributeError, IndexError, OverflowError):
                        continue
        finally:
            path.unlink(missing_ok=True)


def main():
    if sys.argv[1:] != ["--managed-8k"]:
        raise SystemExit("Use --managed-8k to run the supervised Dockweave stage")
    os.umask(0o077)
    home = Path.home()
    directory = home / "Projekte/Dockweave/dockweave-provider-lease-worktree/integrations/gpu-coordinator"
    sys.path.insert(0, str(directory))
    import basalt_qwen4 as coordinator

    def checks(machine, lease, binding, stage, spec_enabled):
        report = coordinator.run_checks(machine, lease, binding, stage, spec_enabled)
        remaining = signal.getitimer(signal.ITIMER_REAL)[0]
        if remaining > 75:
            serve(machine, lease, min(300, remaining - 60))
        return report

    coordinator.run_stage(
        home, home / ".config/dockweave/gpu-coordinator/basalt-qwen4-binding.json", "8k", checks=checks
    )


if __name__ == "__main__":
    main()
