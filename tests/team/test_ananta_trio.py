"""Contract between the standard team, prompt catalog and independent review."""

from pathlib import Path

from agent.services.organization_definition_catalog_service import OrganizationDefinitionCatalogService
from agent.services.seed_blueprint_catalog import SeedBlueprintCatalog
from agent.services.seed_template_catalog import SeedTemplateCatalog


def test_trio_roles_resolve_to_grounded_prompts_and_portraits() -> None:
    team = SeedBlueprintCatalog().get_blueprint("Ananta-Trio")
    assert team
    templates = SeedTemplateCatalog().get_templates_for_team_type("Ananta-Trio")
    prompts = {t["name"]: t["prompt_template"] for t in templates}
    assets = Path(__file__).resolve().parents[2] / "frontend-angular/src/assets/ananta-trio"
    assert len(team["roles"]) == len(prompts) == 3
    for role, name in zip(team["roles"], ("Infinity", "Ananta", "Luna"), strict=True):
        assert role["name"].startswith(name + " – ")
        prompt = prompts[role["template_name"]]
        assert name in prompt and "{{appendix:" not in prompt
        assert b"ANIM" in (assets / f"{name}.webp").read_bytes()[:64]
        assert (assets / f"{name}.png").read_bytes().startswith(b"\x89PNG")


def test_trio_handoffs_require_independent_review() -> None:
    catalog = OrganizationDefinitionCatalogService()
    assert catalog.get_team_blueprint("ananta_trio", 1)
    workflow = catalog.get_workflow_definition("ananta_trio_workflow", 1)
    assert workflow
    steps = workflow["steps"]
    assert [s["step_id"] for s in steps] == ["trio_infinity", "trio_ananta", "trio_luna"]
    available = {"decision_question", "assignment_allowlist"}
    previous = []
    for step in steps:
        role = catalog.get_role_template(step["step_id"], 1)
        assert role and not role["capability_policy"]["write_access_required"]
        assert "worker_orchestration" in role["capability_policy"]["forbidden"]
        assert set(step["inputs"]) <= available
        assert step["depends_on"] == previous
        available.update(step["outputs"])
        previous = [step["step_id"]]
    gate = steps[-1]["gate"]
    assert gate["required"] and gate["independent_principal_required"]
    assert gate["approval_role_ref"] == "trio_luna@1"
    assert steps[-1]["failure_policy"] == "block"
