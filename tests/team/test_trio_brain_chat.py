import pytest

from desktop.windows import brain_chat as brain


@pytest.mark.parametrize("rag, expected", [(1, ["A"]), (2, ["B"]), (3, ["A", "B"])])
def test_local_source_filter(monkeypatch, rag, expected):
    def fetch(session, route, payload):
        assert not session.trust_env and route == "search"
        assert payload == {"query": "Wann? Termin"}
        return {"sources": [{"retrieval": "fts5", "quote": "A"}, {"retrieval": "semantic", "quote": "B"}]}

    def answer(session, role, question, history, sources):
        assert role == "ananta"
        return [s["quote"] for s in sources]

    monkeypatch.setattr(brain, "_get", fetch)
    monkeypatch.setattr(brain, "_answer", answer)
    history = [{"question": "Termin", "answer": "privat"}]
    assert brain.handle("ananta", {"query": "Wann?", "history": history, "rag": rag}) == expected


def test_no_cloud_fallback(monkeypatch):
    def reject(*args, **kwargs):
        pytest.fail("No network calls for invalid or empty retrieval")

    monkeypatch.setattr(brain.requests.Session, "post", reject)
    monkeypatch.setattr(brain, "_get", lambda *args: {"sources": []})
    with pytest.raises(ValueError):
        brain.handle("luna", {"query": "A", "history": [], "rag": 0})
    assert "Keine Treffer" in brain.handle("luna", {"query": "A", "history": [], "rag": 2})


def test_local_model_only_and_no_vault_token(monkeypatch):
    def fail_local(session, url, **kwargs):
        assert url == "http://127.0.0.1:1234/v1/chat/completions"
        assert not kwargs["allow_redirects"] and "headers" not in kwargs
        assert kwargs["json"]["model"] == "qwen3-4b-instruct-local"
        raise brain.requests.ConnectionError()

    monkeypatch.setattr(brain.requests.Session, "post", fail_local)
    sources = [{"retrieval": "fts5", "quote": "Test", "part": 0, "source": "synthetic"}]
    monkeypatch.setattr(brain, "_get", lambda *args: {"sources": sources})
    reply = brain.handle("infinity", {"query": "A", "history": [], "rag": 1})
    assert "Lokale Antwort nicht verfügbar" in reply and "synthetic" in reply
