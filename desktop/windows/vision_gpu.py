"""Private WSL loopback relay and Windows Vulkan worker, connected through anonymous pipes."""

import base64
import hmac
import json
import os
import secrets
import subprocess
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

PROFILES = ("qwen", "inkling", "qwen4", "nanbeige")
GPU_MIB = {"qwen": 5120, "inkling": 23552, "qwen4": 39168, "nanbeige": 8192}
MIN_CACHE_MIB = 512
MAX_CACHE_MIB = 4096
HYBRID_HEADROOM = 10240
CPU_CAP = {"inkling": 3584, "qwen4": 4096}


def select_mode(profile, headroom, demand_available):
    if headroom >= GPU_MIB[profile]:
        return "vulkan"
    if profile in CPU_CAP and headroom >= HYBRID_HEADROOM:
        return "hybrid"
    if profile in CPU_CAP and demand_available and headroom >= CPU_CAP[profile] + 1792:
        return "cpu"
    return "memory"


def cache_budget_mib(profile, headroom):
    """Size the bank at model load. Leave half the extra space for transient allocations."""
    if profile not in CPU_CAP or not HYBRID_HEADROOM <= headroom < GPU_MIB[profile]:
        return 0
    return min(MAX_CACHE_MIB, MIN_CACHE_MIB + (headroom - HYBRID_HEADROOM) // 512 * 256)


def working_set_mib(mode, profile, cache):
    if mode == "cpu":
        return CPU_CAP[profile]
    if mode == "hybrid":
        # Mapped expert pages share memory with Vulkan on the 780M.
        # Use at most a quarter of the surplus for the host working set.
        return 4096 + (cache - MIN_CACHE_MIB) // 2
    return 0


def read_metrics(stream, metrics):
    # Discard server output, including prompts. Only report numeric cache
    # counters and the encoder backend actually announced by mtmd.
    for raw in stream:
        if b"mtmd_backends: using Vulkan" in raw:
            metrics["image_encoder"] = "vulkan"
        elif b"mtmd_backends: using CPU backend" in raw:
            metrics["image_encoder"] = "cpu"
        elif raw.startswith(b"TRIO_PREFETCH active"):
            metrics["prefetch"] = True
        elif raw.startswith(b"TRIO_STATS "):
            parts = raw.split()[1:]
            if len(parts) == 4 and all(x.isdigit() and len(x) <= 20 for x in parts):
                metrics.update(zip(("hits", "misses", "prefetched", "predicted_hits"), map(int, parts)))


def model_files(profile, root, models):
    if profile == "nanbeige":
        folder = models / "Nanbeige-4.3"
        return folder / "Nanbeige4.3-3B-Vision-Q8_0.gguf", folder / "mmproj-Nanbeige4.3-3B-Vision-F32.gguf"
    if profile == "inkling":
        folder = models / "Inkling-2"
        return folder / "Inkling-2-Mini-IQ4_NL.gguf", folder / "mmproj-Inkling-2-Mini-Q8_0.gguf"
    if profile == "qwen4":
        folder = models / "Qwen-4"
        return folder / "Qwen4-35B-A3B-UD-IQ4_XS-00001-of-00002.gguf", folder / "mmproj-F16.gguf"
    if profile == "qwen":
        return root / "Qwen3-VL-2B-Instruct-Q8_0.gguf", root / "mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf"
    raise ValueError("invalid profile")


def available():
    import ctypes as c

    memory = (c.c_ulonglong * 8)()
    memory[0] = 64
    if not c.windll.kernel32.GlobalMemoryStatusEx(c.byref(memory)):
        raise OSError("memory probe failed")
    return min(memory[2], memory[4]) >> 20


def supervise(child, reserve, cap):
    import ctypes as c

    if cap:
        # Keep file-backed pages evictable even on a shared-memory GPU.
        if not c.windll.kernel32.SetProcessWorkingSetSizeEx(
            c.c_void_p(int(child._handle)), c.c_size_t(16 << 20), c.c_size_t(cap << 20), 4
        ):
            raise OSError("cannot limit working set")

    def monitor():
        while child.poll() is None:
            try:
                if available() >= reserve + 512:
                    time.sleep(0.2)
                    continue
            except OSError:
                pass
            child.terminate()
            return

    threading.Thread(target=monitor, daemon=True).start()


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
    models = Path.home() / "Projekte/Lokale-KI-Windows/native/models"
    model, proj = model_files(profile, root, models)
    if not (model.is_file() and proj.is_file()):
        return print("missing", flush=True)
    if profile == "nanbeige" and (model.stat().st_size != 4434786912 or proj.stat().st_size != 1684098816):
        return print("missing", flush=True)
    if profile == "qwen4":
        second = model.with_name(model.name.replace("00001-of", "00002-of"))
        if model.stat().st_size != 20516282464 or not second.exists() or second.stat().st_size != 11520258240:
            return print("missing", flush=True)
    reserve, budget = map(int, sys.argv[2:])
    demand = root / "demand/llama-server.exe"
    headroom = min(budget, available() - reserve)
    mode = select_mode(profile, headroom, demand.is_file())
    if mode == "memory":
        return print(mode, flush=True)
    cpu = mode == "cpu"
    hybrid = mode == "hybrid"
    adaptive = root / "adaptive/llama-server.exe"
    runner = adaptive if hybrid and adaptive.is_file() else root / "build/bin/llama-server.exe"
    cache = cache_budget_mib(profile, headroom)
    cap = working_set_mib(mode, profile, cache)
    metrics = dict(expert_cache_mib=cache, working_set_mib=cap, image_encoder="unknown", prefetch=False)
    key = secrets.token_hex(32)
    port = 9947 + PROFILES.index(profile)
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def fetch(path, content=None):
        req = urllib.request.Request(
            f"http://127.0.0.1:{port}/" + path,
            data=content,
            headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"},
        )
        with opener.open(req, timeout=180 if content else 2) as result:
            return result.read()

    args = [
        str(demand if cpu else runner),
        "--host",
        "127.0.0.1",
        "--port",
        str(port),
        "--device",
        "none" if cpu else "Vulkan0",
        "-m",
        str(model),
        "--mmproj",
        str(proj),
        "--decision-seqs",
        "8",
        "--decision-media-cache",
        "0",
        "-c",
        "2048" if cpu or hybrid else "8192",
        "-t",
        "4",
        "-ngl",
        "0" if cpu else "99",
        "-fa",
        "on",
        "--no-webui",
        "--offline",
        "--no-warmup",
    ]
    small = hybrid and profile == "inkling"
    args.extend(["--parallel", "1", "-b", "64" if small else "256", "-ub", "16" if small else "128"])
    if hybrid:
        args.extend(
            [
                "--cpu-moe",
                "--moe-cache-mib",
                str(cache),
                "--moe-cache-cpu-share",
                "0",
                "--no-repack",
                "--load-mode",
                "mmap",
                "--lazy-mode",
                "on",
                "--mmproj-offload",
            ]
        )
    if cpu:
        args.extend(["--no-repack", "--load-mode", "mmap", "--lazy-mode", "on", "--no-mmproj-offload"])
    args.extend(["-lv", "4"])
    with subprocess.Popen(
        args,
        env=dict(os.environ, LLAMA_API_KEY=key),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        creationflags=subprocess.CREATE_NO_WINDOW,
    ) as child:
        try:
            supervise(child, reserve, cap)
            threading.Thread(target=read_metrics, args=(child.stderr, metrics), daemon=True).start()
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
            print(mode, json.dumps(metrics.copy()), flush=True)
            for request in sys.stdin.buffer:
                try:
                    prefix, encoded = request.split(b" ", 1)
                    route = "v1/chat/completions" if prefix == b"picture" else "v1/decision"
                    data = fetch(route, base64.b64decode(encoded))
                    print(base64.b64encode(data).decode(), json.dumps(metrics.copy()), flush=True)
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
        hybrid = self.server.mode == "hybrid"
        self.send(
            200,
            json.dumps(
                {
                    "status": "ok",
                    "gpu": self.server.profile,
                    "mode": "vulkan" if hybrid else self.server.mode,
                    **self.server.metrics,
                }
            ).encode(),
        )

    def do_POST(self):
        if self.path not in ("/v1/decision", "/v1/trio/picture") or not hmac.compare_digest(
            self.headers.get("Authorization", ""), "Bearer " + os.environ["LLAMA_API_KEY"]
        ):
            return self.send(403)
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length < 12000000:
            return self.send(413)
        body = self.rfile.read(length)
        if len(body) != length:
            return self.send(400)
        prefix = b"decision "
        if self.path == "/v1/trio/picture":
            from picture_payload import chat_payload

            try:
                request = json.loads(body)
                if request["profile"] != self.server.profile:
                    return self.send(409)
                payload = chat_payload(request["payload"], profile=self.server.profile)
                if self.server.mode in ("cpu", "hybrid"):
                    payload["max_tokens"] = min(64, payload["max_tokens"])
                body = json.dumps(payload).encode()
                prefix = b"picture "
            except (TypeError, KeyError, ValueError, IndexError):
                return self.send(400)
        p = self.server.worker
        p.stdin.write(prefix + base64.b64encode(body) + b"\n")
        p.stdin.flush()
        result, _, counters = p.stdout.readline().strip().partition(b" ")
        if counters:
            self.server.metrics = json.loads(counters)
        if not result or result == b"error":
            return self.send(503)
        self.server.last_used = time.monotonic()
        self.send(200, base64.b64decode(result, validate=True))


def resources():
    if not Path(__file__).with_name("limits.py").is_file():
        return 20480, 46080
    from limits import POLICY, stats

    reserve = int(POLICY["reserve_mib"])
    return reserve, min(int(POLICY["standard_mib"]), stats()["available_mib"] - reserve)


def relay(profile):
    root = Path(__file__).parent
    python = (root / "windows-python").read_text().strip()
    script = subprocess.check_output(["wslpath", "-w", str(Path(__file__).resolve())], text=True).strip()
    with HTTPServer(("127.0.0.1", 8096), Handler) as server:
        server.profile = profile
        # Windows releases the former worker's mappings asynchronously.
        for attempt in range(7):
            reserve, budget = resources()
            # A recently unloaded model can still occupy several GiB. Give
            # Vulkan a chance before committing to a CPU-only worker.
            if select_mode(profile, budget, True) in ("hybrid", "vulkan") or attempt == 6:
                break
            time.sleep(0.65)
        command = [python, "-I", script, profile, str(reserve), str(budget)]
        with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as p:
            mode, _, counters = p.stdout.readline().strip().decode().partition(" ")
            server.metrics = json.loads(counters) if counters else {}
            if mode not in ("vulkan", "cpu", "hybrid"):
                sys.exit({"memory": 42, "missing": 43}.get(mode, 44))
            server.mode = mode
            server.worker = p
            server.timeout = 2
            server.last_used = time.monotonic()
            idle = 120 if mode != "vulkan" else 300
            try:
                while p.poll() is None and time.monotonic() - server.last_used < idle:
                    server.handle_request()
            finally:
                p.stdin.close()


if __name__ == "__main__":
    if len(sys.argv) != (4 if os.name == "nt" else 2) or sys.argv[1] not in PROFILES:
        sys.exit(2)
    if os.name == "nt":
        windows(sys.argv[1])
    else:
        relay(sys.argv[1])
