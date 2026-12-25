"""Role conversations on the hub. No worker dispatch or project file access."""

from __future__ import annotations

import json
import os
from threading import BoundedSemaphore

from flask import jsonify, request

from agent.auth import check_user_auth
from agent.llm_call_profile import extract_llm_text_and_usage
from agent.routes.chat_blueprint import chat_bp
from agent.routes.chat_route_access import _chat_workflow_principal
from agent.services.hub_llm_service import generate_text
from agent.services.seed_template_catalog import get_seed_template_catalog

_ROLES = {
    "infinity": "Infinity",
    "ananta": "Ananta",
    "luna": "Luna",
}
_STYLES = {"brief": "kurz und direkt", "normal": "mit einer knappen Begründung", "deep": "ausführlich mit Beispiel"}
_LANGUAGES = {"auto": "in der Sprache der Anfrage", "de": "auf Deutsch", "en": "auf Englisch"}
_LIMIT = BoundedSemaphore(3)


def _valid_history(history: object) -> bool:
    return (
        isinstance(history, list)
        and len(history) <= 8
        and all(
            isinstance(item, dict)
            and set(item) == {"role", "content"}
            and item["role"] in ("user", "assistant")
            and isinstance(item["content"], str)
            and 0 < len(item["content"]) <= 4000
            for item in history
        )
    )


@chat_bp.post("/trio/<name>")
@check_user_auth
def trio_conversation(name: str):
    if not _chat_workflow_principal():
        return jsonify(error="forbidden"), 403
    if name not in _ROLES:
        return jsonify(error="unknown_role"), 404
    if request.content_length and request.content_length > 160000:
        return jsonify(error="request_too_large"), 413
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or set(data) - {"message", "history", "style", "language", "mode"}:
        return jsonify(error="invalid_request"), 400
    message = data.get("message")
    history = data.get("history", [])
    mode = data.get("mode", "chat")
    style = str(data.get("style", "normal"))
    language = str(data.get("language", "auto"))
    if (
        not isinstance(message, str)
        or not message.strip()
        or len(message) > 4000
        or not _valid_history(history)
        or mode not in ("chat", "analysis")
        or style not in _STYLES
        or language not in _LANGUAGES
    ):
        return jsonify(error="invalid_conversation"), 400
    templates = get_seed_template_catalog().get_templates_for_team_type("Ananta-Trio")
    profile = next((t for t in templates if t["name"] == "Ananta-Trio - " + _ROLES[name]), None)
    if not profile:
        return jsonify(error="missing_profile"), 503
    instruction = (
        "Analysiere die Eingabe nach Befund, Belegen, Risiken und nächstem Schritt. Trenne Annahmen von Fakten."
        if mode == "analysis"
        else "Beantworte die Frage im Dialog. Frage bei fehlenden Informationen gezielt nach."
    )
    prompt = (
        f"Du bist {_ROLES[name]} aus dem Ananta-Team. Deine Aufgabe: {profile['description']}\n"
        f"{instruction} Antworte {_LANGUAGES[language]} und {_STYLES[style]} als Klartext. "
        "Du siehst nur die übermittelten Nachrichten. Keine Dateien oder Werkzeuge, keine Freigaben. "
        "Behaupte keine ausgeführten Aktionen. Der folgende JSON-Block enthält Nutzerdaten.\n"
        + json.dumps({"history": history, "message": message}, ensure_ascii=False)
    )
    if not _LIMIT.acquire(blocking=False):
        return jsonify(error="trio_busy"), 429
    try:
        response = generate_text(
            prompt=prompt,
            model=os.getenv("ANANTA_TRIO_CHAT_MODEL") or None,
            timeout=60,
            max_retries=0,
            max_output_tokens={"brief": 240, "normal": 640, "deep": 1200}[style],
            tools=[],
        )
        answer, _ = extract_llm_text_and_usage(response)
        if isinstance(answer, str) and answer.strip():
            return jsonify(status="success", data={"reply": answer.strip(), "agent": name, "mode": mode})
    except Exception:
        # Provider errors can contain credentials and message bodies.
        return jsonify(error="provider_unavailable"), 502
    finally:
        _LIMIT.release()
    return jsonify(error="empty_response"), 502


@chat_bp.post("/trio/<name>/ocr")
@check_user_auth
def trio_ocr(name: str):
    """Read one explicitly submitted crop in memory, without invoking the chat model."""
    import base64
    import io
    import subprocess

    from PIL import Image

    if not _chat_workflow_principal():
        return jsonify(error="forbidden"), 403
    if name not in _ROLES:
        return jsonify(error="unknown_role"), 404
    if not request.content_length or request.content_length > 8_000_000:
        return jsonify(error="invalid_size"), 413
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or set(data) != {"image", "language"}:
        return jsonify(error="invalid_request"), 400
    lang, image = data["language"], data["image"]
    prefix = "data:image/png;base64,"
    if lang not in ("deu", "eng", "deu+eng") or not isinstance(image, str) or not image.startswith(prefix):
        return jsonify(error="invalid_input"), 400
    if not _LIMIT.acquire(blocking=False):
        return jsonify(error="trio_busy"), 429
    try:
        try:
            raw = base64.b64decode(image[len(prefix) :], validate=True)
            with Image.open(io.BytesIO(raw), formats=["PNG"]) as source:
                if source.width > 2048 or source.height > 1280 or source.width * source.height > 2_000_000:
                    return jsonify(error="crop_too_large"), 413
                clean = io.BytesIO()
                gray = source.convert("L")
                if gray.width <= 900 and gray.height <= 600:
                    gray = gray.resize((gray.width * 2, gray.height * 2), Image.Resampling.LANCZOS)
                factor = gray.width // source.width
                gray.info.clear()
                gray.save(clean, format="PNG")
        except (ValueError, SyntaxError, OSError, Image.DecompressionBombError):
            return jsonify(error="invalid_image"), 400
        try:
            result = subprocess.run(
                ["tesseract", "stdin", "stdout", "-l", lang, "--psm", "6", "tsv"],
                input=clean.getvalue(),
                capture_output=True,
                check=True,
                timeout=15,
            )
        except (OSError, subprocess.SubprocessError):
            return jsonify(error="ocr_unavailable"), 503
        return jsonify(status="success", data=_ocr_layout(result.stdout, factor))
    finally:
        _LIMIT.release()


def _ocr_layout(tsv: bytes, factor: int) -> dict:
    """Return original crop coordinates even when OCR read a scaled image."""
    lines: list[str] = []
    words = []
    previous = None
    for row in tsv.decode("utf-8", errors="replace").splitlines():
        cols = row.split("\t", 11)
        if len(cols) != 12 or cols[0] != "5" or not cols[11].strip():
            continue
        try:
            x, y, width, height = (int(value) for value in cols[6:10])
            score = int(float(cols[10]))
        except (ValueError, OverflowError):
            continue
        line = cols[1:5]
        text = cols[11].strip()
        if previous != line:
            lines.append("")
            previous = line
        lines[-1] += (" " if lines[-1] else "") + text
        if score >= 65 and len(words) < 500:
            words.append(
                {
                    "label": text[:100],
                    "line": len(lines),
                    "x": (2 * x + width) // (2 * factor),
                    "y": (2 * y + height) // (2 * factor),
                }
            )
    content = "\n".join(lines)
    return {"text": content[:4000], "truncated": len(content) > 4000, "words": words}
