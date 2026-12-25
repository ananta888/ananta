"""Worker-local transports. Only the fixed, public provider receives its credential."""

import os
import shutil
import stat
import subprocess
import tempfile
from pathlib import Path

import requests

from agent.cli_backends.budget import check_prompt_budget, prompt_token_limit
from agent.cli_backends.semaphore import _acquire_backend_permit


def _key() -> str:
    key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if key:
        return key
    path = Path.home() / ".config/secrets/deepseek.env"
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise PermissionError("private credential file required")
    for line in path.read_text(encoding="utf-8").splitlines():
        name, _, value = line.removeprefix("export ").partition("=")
        if name.strip() == "DEEPSEEK_API_KEY" and value.strip():
            return value.strip().strip("'").strip('"')
    raise ValueError("missing DeepSeek credential")


def _flash(prompt: str, timeout: int) -> str:
    with requests.Session() as session:
        session.trust_env = False
        response = session.post(
            "https://api.deepseek.com/chat/completions",
            headers={"Authorization": "Bearer " + _key()},
            json={"model": "deepseek-flash", "messages": [{"role": "user", "content": prompt}], "stream": False},
            allow_redirects=False,
            timeout=(5, timeout),
        )
        if response.status_code != 200:
            raise ValueError("DeepSeek unavailable")
        return response.json()["choices"][0]["message"]["content"]


def _astra(prompt: str, effort: str, timeout: int) -> str:
    exe = shutil.which("codex")
    if not exe:
        raise FileNotFoundError("Codex CLI required")
    env = {k: os.environ[k] for k in ("PATH", "HOME", "CODEX_HOME", "LANG") if k in os.environ}
    with tempfile.TemporaryDirectory(prefix="ananta-trio-") as cwd:
        login = subprocess.run([exe, "login", "status"], cwd=cwd, env=env, capture_output=True, text=True, timeout=10)
        if login.returncode or "logged in using chatgpt" not in (login.stdout + login.stderr).lower():
            raise ValueError("ChatGPT login required")
        args = [
            exe,
            "exec",
            "--ephemeral",
            "--ignore-user-config",
            "--skip-git-repo-check",
            "--sandbox",
            "read-only",
            "--disable",
            "multi_agent",
            "--model",
            "gpt-6.3-astra",
            "-c",
            'web_search="disabled"',
            "-c",
            'model_provider="openai"',
            "-c",
            f'model_reasoning_effort="{effort}"',
            "-c",
            "features.shell_tool=false",
            "-",
        ]
        result = subprocess.run(args, cwd=cwd, env=env, input=prompt, text=True, capture_output=True, timeout=timeout)
        if result.returncode:
            raise ValueError("Codex failed")
        return result.stdout


def infer(backend: str, model: str, effort: str, prompt: str, timeout: int) -> tuple[int, str, str, str]:
    if (backend, model, effort) not in {
        ("codex", "gpt-6.3-astra", "low"),
        ("codex", "gpt-6.3-astra", "high"),
        ("deepseek", "deepseek-flash", ""),
    }:
        return 1, "", "trio_unknown_model", backend
    error = check_prompt_budget(prompt, max_tokens=prompt_token_limit(backend, model=model, local=False))
    if error is not None:
        return (*error, backend)
    try:
        with _acquire_backend_permit(backend, timeout=timeout) as ticket:
            if not ticket.acquired:
                return 1, "", "trio_backend_busy", backend
            output = _flash(prompt, timeout) if backend == "deepseek" else _astra(prompt, effort, timeout)
            if not isinstance(output, str) or not output.strip():
                raise ValueError("empty output")
            return 0, output, "", backend
    except (
        OSError,
        ValueError,
        TypeError,
        KeyError,
        IndexError,
        subprocess.SubprocessError,
        requests.RequestException,
    ):
        return 1, "", "trio_provider_unavailable", backend
