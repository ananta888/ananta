import pytest

from desktop.windows import navigation as nav


def test_local_only(monkeypatch):
    def post(session, url, **kwargs):
        assert not session.trust_env and not kwargs["allow_redirects"]
        assert url == "http://127.0.0.1:1234/v1/chat/completions"
        assert kwargs["json"]["model"] == "qwen3-4b-instruct-local"
        assert "vertical" in kwargs["json"]["messages"][0]["content"]
        raise TimeoutError()

    monkeypatch.setattr(nav.requests.Session, "post", post)
    with pytest.raises(TimeoutError):
        nav.decide("luna", dict(route="local", terrain="edge", edges=1))


@pytest.mark.parametrize(
    "role,backend,effort", [("ananta", "codex", "low"), ("luna", "codex", "high"), ("infinity", "deepseek", "")]
)
def test_agent(monkeypatch, role, backend, effort):
    from agent.services.task_scoped import trio_models

    def fake(*args):
        assert args[0] == backend and args[2] == effort
        return 0, "LEFT", "", backend

    monkeypatch.setattr(trio_models, "infer", fake)
    assert nav.decide(role, dict(route="agent", terrain="revisit", edges=0)) == {"value": "LEFT"}


@pytest.mark.parametrize("route", ["astra-low", "astra-high", "flash"])
def test_explicit(monkeypatch, route):
    from agent.cli_backends import trio_inference

    def fake(backend, model, effort, prompt, timeout):
        assert backend == ("deepseek" if route == "flash" else "codex")
        return 0, "move to 1,2", "", backend

    monkeypatch.setattr(trio_inference, "infer", fake)
    with pytest.raises(ValueError, match="unknown movement"):
        nav.decide("luna", dict(route=route, terrain="edge", edges=3))


@pytest.mark.parametrize(
    "data", [dict(image="pixels"), dict(text="abc"), dict(route="unknown"), dict(edges=True), dict(terrain="private")]
)
def test_no_arbitrary_context(data):
    with pytest.raises(ValueError):
        nav.decide("ananta", dict(route="local", terrain="edge", edges=1) | data)
