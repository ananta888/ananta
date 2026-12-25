"""Model contracts at the Ananta worker boundary, without paid inference."""

import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from agent.cli_backends import trio_inference as transport
from agent.services.task_scoped.cli_invocation import invoke_cli_runner
from agent.services.task_scoped.trio_models import TrioDenied, resolve_trio

CATALOG = Path(__file__).resolve().parents[2] / "config/blueprints/standard/workflows.d/ananta-trio.json"
FLOW = json.loads(CATALOG.read_text())["workflow_definitions"][0]


def task_for(index):
    step = FLOW["steps"][index]
    ids = dict(organization_id="org", team_id="team", role_slot_id="slot")
    return {
        "task_kind": step["task_kind"],
        "worker_execution_context": {
            "organization_workflow_step_binding": dict(
                ids,
                schema="organization_workflow_step_binding.v1",
                step_id=step["step_id"],
                workflow_ref=f"{FLOW['key']}@{FLOW['version']}",
            ),
            "task_proposal_binding": dict(
                ids,
                schema="worker_task_proposal_binding.v1",
                dispatch_lease_id="lease",
                role_template_ref=step["owner_role_ref"],
            ),
        },
    }


@pytest.mark.parametrize(("index", "effort"), [(1, "low"), (2, "high")])
def test_codex_worker(index, effort, monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "not-for-codex")
    monkeypatch.setattr(transport.shutil, "which", lambda _: "/usr/bin/codex")
    proc = Mock(
        side_effect=[
            SimpleNamespace(returncode=0, stdout="", stderr="Logged in using ChatGPT"),
            SimpleNamespace(returncode=0, stdout="answer"),
        ]
    )
    monkeypatch.setattr(transport.subprocess, "run", proc)
    run = resolve_trio(task_for(index), {})
    assert invoke_cli_runner(run, prompt="sample", timeout=10, model="ignored") == (0, "answer", "", "codex")
    args = proc.call_args.args[0]
    assert "gpt-6.3-astra" in args and f'model_reasoning_effort="{effort}"' in args
    assert "OPENAI_API_KEY" not in proc.call_args.kwargs["env"]
    assert "read-only" in args and "sample" not in args


def test_flash_worker(monkeypatch):
    monkeypatch.setenv("DEEPSEEK_API_KEY", "test-token")
    post = Mock(
        return_value=SimpleNamespace(status_code=200, json=lambda: {"choices": [{"message": {"content": "result"}}]})
    )
    monkeypatch.setattr(transport.requests.Session, "post", post)
    run = resolve_trio(task_for(0), {})
    assert invoke_cli_runner(run, prompt="sample", timeout=10) == (0, "result", "", "deepseek")
    assert post.call_args.kwargs["json"]["model"] == "deepseek-flash"
    assert post.call_args.kwargs["allow_redirects"] is False


def test_closed_on_denial(monkeypatch):
    assert resolve_trio({}, {}) is None
    task = task_for(1)
    with pytest.raises(TrioDenied):
        resolve_trio(task, {"context_policy": {"llm_scope": "local_only"}})
    with pytest.raises(TrioDenied):
        resolve_trio(task, {}, research={"sources": [{"sensitivity": "secret"}]})
    monkeypatch.setattr(transport.shutil, "which", lambda _: None)
    assert resolve_trio(task, {})(prompt="sample", timeout=10)[0] != 0
    task["worker_execution_context"]["task_proposal_binding"]["role_template_ref"] = "trio_luna@1"
    with pytest.raises(TrioDenied):
        resolve_trio(task, {})
    del task["worker_execution_context"]["task_proposal_binding"]
    with pytest.raises(TrioDenied):
        resolve_trio(task, {})


@pytest.mark.parametrize("index", [0, 1, 2])
@pytest.mark.parametrize("blocked", [None, "catalog", "summary"])
def test_admitted_step_uses_bound_worker(index, blocked, monkeypatch):
    from agent.services.task_scoped import propose_step as step

    task = task_for(index)
    service = Mock()
    service._require_task.return_value = task
    service._terminal_parent_goal_guard.return_value = None
    service._forward_task_request_if_remote.return_value = None
    service._build_source_catalog_from_execution_context.return_value = None
    request = SimpleNamespace(prompt="test", model_dump=lambda: {}, strategy_mode="compare", research_context=None)
    config = Mock()
    config.get_effective_config.return_value = SimpleNamespace(config={})
    monkeypatch.setattr(step, "get_goal_config_runtime_service", lambda: config)
    bridge = Mock()
    bridge.build_context.return_value = {}
    if blocked == "catalog":
        service._build_source_catalog_from_execution_context.return_value = {
            "sources": [{"allowed_for_llm_scope": False}]
        }
    if blocked == "summary":
        bridge.build_context.return_value = {"artifacts": [{"metadata": {"contains_secrets": True}}]}
    monkeypatch.setattr(step, "get_research_context_bridge_service", lambda: bridge)
    run = Mock(return_value="sent")
    monkeypatch.setattr(step, "propose_single_task_step", run)
    response = step._run_propose_step_admitted(
        service, "task", request, cli_runner=Mock(), forwarder=Mock(), tool_definitions_resolver=Mock()
    )
    assert (
        service._build_source_catalog_from_execution_context.call_args.kwargs["llm_scope"] == "external_cloud_allowed"
    )
    if blocked:
        assert response.code == 409 and response.message == "trio_external_model_prohibited"
        run.assert_not_called()
        return
    assert response == "sent"
    assert run.call_args.kwargs["cli_runner"] == resolve_trio(task, {})


@pytest.mark.parametrize(
    "restriction",
    [
        {"llm_scope": "no_llm"},
        {"llm_scope": "trusted_private_cloud"},
        {"cloud_allowed": False},
        {"contains_customer_data": True},
        {"raw_allowed": False},
        {"sensitivity": "internal_medium"},
    ],
)
def test_trio_respects_external_policy(restriction):
    with pytest.raises(TrioDenied, match="trio_external_model_prohibited"):
        resolve_trio(task_for(0), {}, research={"metadata": restriction})
