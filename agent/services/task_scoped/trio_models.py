"""Fixed model bindings for admitted Ananta-Trio worker proposals only."""

from dataclasses import dataclass
from typing import Any

from agent.cli_backends.trio_inference import infer


@dataclass(frozen=True)
class TrioModel:
    backend: str
    model: str
    effort: str
    kind: str

    def __call__(self, *, prompt: str, timeout: int, **_kwargs: Any):
        return infer(self.backend, self.model, self.effort, prompt, timeout)


MODELS = {
    "trio_infinity": TrioModel("deepseek", "deepseek-flash", "", "planning"),
    "trio_ananta": TrioModel("codex", "gpt-6.3-astra", "low", "planning"),
    "trio_luna": TrioModel("codex", "gpt-6.3-astra", "high", "gate_review"),
}


class TrioDenied(ValueError):
    """Stop instead of silently falling through to an unrelated model."""


def _restricted(value: object) -> bool:
    if hasattr(type(value), "model_dump"):
        value = value.model_dump()
    if isinstance(value, dict):
        if "llm_scope" in value and value["llm_scope"] != "external_cloud_allowed":
            return True
        if any(
            value.get(flag) is False
            for flag in (
                "allow_external_llm",
                "cloud_allowed",
                "allowed_for_llm_scope",
                "raw_allowed",
            )
        ):
            return True
        if value.get("contains_customer_data") or value.get("contains_secrets"):
            return True
        if "sensitivity" in value and value["sensitivity"] not in ("public", "internal_low"):
            return True
        return any(_restricted(v) for v in value.values())
    if isinstance(value, (tuple, list)):
        return any(_restricted(v) for v in value)
    return False


def restricted_trio_context(*values: object) -> bool:
    """Check the final catalog and hydrated context as well as dispatch metadata."""
    return _restricted(values)


def resolve_trio(task: dict, cfg: dict, *, research: object = None) -> TrioModel | None:
    context = task.get("worker_execution_context") or {}
    if not isinstance(context, dict):
        return None
    step = context.get("organization_workflow_step_binding") or {}
    if not isinstance(step, dict) or step.get("workflow_ref") != "ananta_trio_workflow@1":
        return None
    binding = context.get("task_proposal_binding") or {}
    if not isinstance(binding, dict) or binding.get("schema") != "worker_task_proposal_binding.v1":
        raise TrioDenied("trio_worker_assignment_required")
    if step.get("schema") != "organization_workflow_step_binding.v1" or not binding.get("dispatch_lease_id"):
        raise TrioDenied("trio_invalid_dispatch")
    for field in ("organization_id", "team_id", "role_slot_id"):
        if not step.get(field) or binding.get(field) != step[field]:
            raise TrioDenied("trio_assignment_mismatch")
    key = step.get("step_id")
    profile = MODELS.get(str(key))
    if not profile or task.get("task_kind") != profile.kind:
        raise TrioDenied("trio_step_mismatch")
    if binding.get("role_template_ref") != str(key) + "@1":
        raise TrioDenied("trio_role_mismatch")
    if _restricted((task, cfg, research)) or context.get("research_destination_binding"):
        raise TrioDenied("trio_external_model_prohibited")
    return profile
