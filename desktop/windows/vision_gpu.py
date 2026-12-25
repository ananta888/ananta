"""Private WSL loopback relay and Windows Vulkan worker, connected through anonymous pipes."""

import base64
import hmac
import json
import os
import secrets
import subprocess
import sys
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

PROFILES = ("qwen", "inkling")


def windows_job():
    """Tie llama-server to the lifetime of the Windows pipe reader, even on WSL shutdown."""
    import ctypes as c
    from ctypes import wintypes as w

    class Limits(c.Structure):
        _fields_ = [
            ("process_time", c.c_longlong),
            ("job_time", c.c_longlong),
            ("flags", w.DWORD),
            ("min_ws", c.c_size_t),
            ("max_ws", c.c_size_t),
            ("active", w.DWORD),
            ("affinity", c.c_size_t),
            ("priority", w.DWORD),
            ("scheduling", w.DWORD),
            ("io", c.c_ulonglong * 6),
            ("memory", c.c_size_t * 4),
        ]

    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.CreateJobObjectW.restype = w.HANDLE
    kernel.GetCurrentProcess.restype = w.HANDLE
    kernel.SetInformationJobObject.argtypes = [w.HANDLE, w.DWORD, c.c_void_p, w.DWORD]
    kernel.AssignProcessToJobObject.argtypes = [w.HANDLE, w.HANDLE]
    job = kernel.CreateJobObjectW(None, None)
    limits = Limits()
    limits.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    if not job or not kernel.SetInformationJobObject(job, 9, c.byref(limits), c.sizeof(limits)):
        raise c.WinError(c.get_last_error())
    if not kernel.AssignProcessToJobObject(job, kernel.GetCurrentProcess()):
        raise c.WinError(c.get_last_error())


def windows(profile):
    windows_job()
    root = Path(os.environ["LOCALAPPDATA"]) / "AnantaTrio/vision-vk"
    if profile == "inkling":
        folder = Path.home() / "Projekte/Lokale-KI-Windows/native/models/Inkling-2"
        model = folder / "Inkling-2-Mini-IQ4_NL.gguf"
        proj = folder / "mmproj-Inkling-2-Mini-Q8_0.gguf"
    else:
        model = root / "Qwen3-VL-2B-Instruct-Q8_0.gguf"
        proj = root / "mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf"
    key = secrets.token_hex(32)
    port = 9947 if profile == "qwen" else 9948
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def fetch(path, content=None):
        req = urllib.request.Request(
            f"http://127.0.0.1:{port}/" + path,
            data=content,
            headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
        )
        with opener.open(req, timeout=50) as result:
            return result.read()

    args = [
        str(root / "build/bin/llama-server.exe"),
        "--host",
        "127.0.0.1",
        "--port",
        str(port),
        "--device",
        "Vulkan0",
        "-m",
        str(model),
        "--mmproj",
        str(proj),
        "--decision-seqs",
        "8",
        "--decision-media-cache",
        "0",
        "-c",
        "8192",
        "-t",
        "4",
        "-ngl",
        "99",
        "-fa",
        "on",
        "--no-webui",
        "--offline",
        "--no-warmup",
    ]
    with subprocess.Popen(
        args,
        env=dict(os.environ, LLAMA_API_KEY=key),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=subprocess.CREATE_NO_WINDOW,
    ) as child:
        try:
            for _ in range(240):
                if child.poll() is not None:
                    return
                try:
                    fetch("health")
                    fetch("v1/models")
                    if child.poll() is not None:
                        return
                    break
                except OSError:
                    time.sleep(0.25)
            else:
                return
            print("ready", flush=True)
            for request in sys.stdin.buffer:
                try:
                    data = fetch("v1/decision", base64.b64decode(request))
                    print(base64.b64encode(data).decode(), flush=True)
                except OSError:
                    print("error", flush=True)
        finally:
            if child.poll() is None:
                child.terminate()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(8)

    def send(self, code, payload=b"{}"):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path != "/health" or self.server.worker.poll() is not None:
            return self.send(503)
        self.send(200, json.dumps({"status": "ok", "gpu": self.server.profile}).encode())

    def do_POST(self):
        if self.path != "/v1/decision" or not hmac.compare_digest(
            self.headers.get("Authorization", ""), "Bearer " + os.environ["LLAMA_API_KEY"]
        ):
            return self.send(403)
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length < 12000000:
            return self.send(413)
        body = self.rfile.read(length)
        if len(body) != length:
            return self.send(400)
        p = self.server.worker
        p.stdin.write(base64.b64encode(body) + b"\n")
        p.stdin.flush()
        result = p.stdout.readline().strip()
        if not result or result == b"error":
            return self.send(503)
        self.send(200, base64.b64decode(result, validate=True))


def relay(profile):
    root = Path(__file__).parent
    python = (root / "windows-python").read_text().strip()
    script = subprocess.check_output(["wslpath", "-w", str(Path(__file__).resolve())], text=True).strip()
    with HTTPServer(("127.0.0.1", 8096), Handler) as server:
        server.profile = profile
        with subprocess.Popen([python, "-I", script, profile], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as p:
            if p.stdout.readline().strip() != b"ready":
                return
            server.worker = p
            server.timeout = 2
            while p.poll() is None:
                server.handle_request()


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in PROFILES:
        sys.exit(2)
    if os.name == "nt":
        windows(sys.argv[1])
    else:
        relay(sys.argv[1])
