"""Steer with a fixed vocabulary. No images, OCR, coordinates or user prompts."""

import sys
from pathlib import Path

import requests

LOCAL_MODEL = "qwen3-4b-instruct-local"
ROLES = ("infinity", "ananta", "luna")
ROUTES = ("local", "agent", "astra-low", "astra-high", "flash")
ACTIONS = ("STRAIGHT", "LEFT", "RIGHT", "EDGE")


def decide(role, body):
    if role not in ROLES or not isinstance(body, dict) or set(body) != {"route", "terrain", "edges"}:
        raise ValueError("invalid navigation request")
    route, terrain, edges = body["route"], body["terrain"], body["edges"]
    if (
        route not in ROUTES
        or terrain not in ("open", "edge", "revisit")
        or type(edges) is not int
        or not 0 <= edges <= 3
    ):
        raise ValueError("invalid navigation state")
    border = ("none", "vertical", "horizontal", "corner")[edges]
    prompt = (
        "Choose a movement for a desktop pet exploring new space. Respond with exactly one word. "
        "STRAIGHT to continue, LEFT or RIGHT to turn when revisiting, EDGE to follow a visible border. "
        f"Terrain: {terrain}. Border: {border}."
    )
    if route == "local":
        with requests.Session() as session:
            session.trust_env = False
            response = session.post(
                "http://127.0.0.1:1234/v1/chat/completions",
                json={
                    "model": LOCAL_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0,
                    "max_tokens": 6,
                    "stream": False,
                },
                timeout=(2, 10),
                allow_redirects=False,
            )
            if response.status_code != 200:
                raise ValueError("local model unavailable")
            answer = response.json()["choices"][0]["message"]["content"]
    else:
        # The installed bridge runs outside the checkout.
        for root in (Path(__file__).resolve().parents[2], Path.home() / "Projekte/Ananta/ananta"):
            if (root / "agent/services/task_scoped/trio_models.py").is_file():
                sys.path.insert(0, str(root))
                break
        from agent.cli_backends.trio_inference import infer
        from agent.services.task_scoped.trio_models import MODELS

        if route == "agent":
            profile = MODELS["trio_" + role]
            code, answer, _, _ = profile(prompt=prompt, timeout=30)
        else:
            backend, model, effort = {
                "astra-low": ("codex", "gpt-6.3-astra", "low"),
                "astra-high": ("codex", "gpt-6.3-astra", "high"),
                "flash": ("deepseek", "deepseek-flash", ""),
            }[route]
            code, answer, _, _ = infer(backend, model, effort, prompt, 30)
        if code:
            raise ValueError("model unavailable")
    action = str(answer).strip().upper()
    if action not in ACTIONS:
        raise ValueError("unknown movement")
    return {"value": action}
