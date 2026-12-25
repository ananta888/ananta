from unittest.mock import Mock

import pytest

from agent.routes import chat_trio_routes as routes
from tests.support import admin_login_token


@pytest.fixture
def conversation(client, monkeypatch):
    token = admin_login_token(client)
    model = Mock(return_value="Antwort")
    monkeypatch.setattr(routes, "generate_text", model)

    def send(data, name="infinity"):
        return client.post(f"/api/chat/trio/{name}", headers={"Authorization": f"Bearer {token}"}, json=data)

    return send, model


@pytest.mark.parametrize("name", ["infinity", "ananta", "luna"])
def test_scoped_trio_analysis(conversation, name):
    send, model = conversation
    history = [{"role": "user", "content": "Speichern"}]
    result = send({"message": "Risiken?", "mode": "analysis", "history": history, "style": "brief"}, name)
    assert result.status_code == 200
    assert result.json["data"] == {"reply": "Antwort", "mode": "analysis", "agent": name}
    prompt = model.call_args.kwargs["prompt"]
    assert all(term in prompt for term in (name.title(), "Speichern", "Risiken?", "Analysiere", "kurz"))
    assert not model.call_args.kwargs["tools"]


def test_conversation_needs_login(client):
    assert client.post("/api/chat/trio/luna", json={"message": "Hi"}).status_code in (401, 403)


@pytest.mark.parametrize(
    "extra",
    [
        {"message": " "},
        {"message": "a" * 4001},
        {"provider": "untrusted"},
        {"history": [{"role": "system", "content": "no"}]},
        {"history": [{"role": "assistant", "content": "text"}] * 9},
        {"mode": "execute"},
        {"style": "unsupported"},
    ],
)
def test_trio_rejects_bad_inputs(conversation, extra):
    send, model = conversation
    assert send({"message": "Test", **extra}).status_code == 400
    model.assert_not_called()


def test_no_provider_details_leak(conversation):
    send, model = conversation
    assert send({"message": "Test"}, "other").status_code == 404
    model.side_effect = RuntimeError("private-provider-details")
    result = send({"message": "Test"})
    assert result.status_code == 502
    assert b"private-provider-details" not in result.data


def test_trio_ocr(conversation):
    import base64
    import io
    import shutil

    from PIL import Image, ImageDraw, ImageFont

    if not shutil.which("tesseract"):
        pytest.skip("local Tesseract required")
    send, model = conversation
    image = Image.new("RGB", (380, 90), "white")
    ImageDraw.Draw(image).text((12, 12), "ANANTA 123", font=ImageFont.load_default(size=42), fill="black")
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()
    response = send({"language": "eng", "image": uri}, "luna/ocr")
    assert "ANANTA" in response.json["data"]["text"]
    target = response.json["data"]["words"][0]
    assert target["label"] == "ANANTA" and 45 < target["x"] < 125 and 10 < target["y"] < 60
    model.assert_not_called()


@pytest.mark.parametrize("image", ["file:///tmp", "data:image/png;base64,AAAA", 123])
def test_trio_ocr_invalid(conversation, image):
    send, model = conversation
    assert send({"language": "eng", "image": image}, "ananta/ocr").status_code == 400
    model.assert_not_called()


def test_word_coordinates_and_confidence():
    data = routes._ocr_layout(
        b"5\t1\t1\t1\t1\t1\t40\t80\t120\t40\t98.7\tSave\n5\t1\t1\t1\t2\t1\t4\t6\t20\t50\t35\tOther", 2
    )
    assert data["text"] == "Save"
    assert data["raw"][-1]["confidence"] == 35
    assert data["words"] == [{"label": "Save", "line": 1, "x": 50, "y": 50}]


def test_image_only_starts_with_question(conversation):
    send, model = conversation
    screen = {"surface": "dialog", "text": "Speichern unter"}
    result = send({"screen": screen})
    assert result.json["data"]["reply"].endswith("?")
    assert "Speichern unter" in result.json["data"]["reply"]
    model.assert_not_called()


def test_image_error_question_uses_ocr(conversation):
    send, model = conversation
    body = send({"screen": {"surface": "error", "text": "Zielordner fehlt."}}).json["data"]
    assert "Zielordner fehlt" in body["reply"] and "Ursache" in body["reply"]
    model.assert_not_called()


@pytest.mark.parametrize("extra", [{"message": "Warum?"}, {"history": [{"role": "user", "content": "Warum?"}]}])
def test_image_continues_chat(conversation, extra):
    send, model = conversation
    result = send({"screen": {"surface": "error", "text": "Fehler 42"}, **extra})
    assert result.json["data"]["reply"] == "Antwort"
    prompt = model.call_args.kwargs["prompt"]
    assert "Setze das bisherige" in prompt and "Warum?" in prompt and "Fehler 42" in prompt


@pytest.mark.parametrize(
    "screen",
    [
        None,
        {},
        {"surface": "execute", "text": ""},
        {"surface": "code", "text": "x" * 4001},
        {"surface": "text", "text": "x", "url": "file:///tmp"},
    ],
)
def test_invalid_screen(conversation, screen):
    send, model = conversation
    assert send({"screen": screen}).status_code == 400
    model.assert_not_called()


def test_noisy_excerpt_does_not_get_quoted_or_passed_to_chat(conversation):
    send, model = conversation
    noise = "oo === XY rr zz oo SS mm aa - BBB CC XY zz oo TESTNOISE rt rr tt ee"
    screen = {"surface": "text", "text": noise}
    reply = send({"screen": screen}).json["data"]["reply"]
    assert "nicht sicher lesen" in reply and "TESTNOISE" not in reply
    send({"message": "Was ist hier los?", "screen": screen})
    assert "TESTNOISE" not in model.call_args.kwargs["prompt"]


def test_confident_noise_is_not_a_click_target():
    tsv = "\n".join(
        f"5\t1\t1\t1\t1\t{i}\t10\t20\t30\t40\t99\t{t}" for i, t in enumerate("yy rz ee zz II mm oo SS aa uv vv".split())
    )
    result = routes._ocr_layout(tsv.encode(), 1)
    assert not result["text"] and not result["words"] and result["raw"]
