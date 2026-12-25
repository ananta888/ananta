"""Compile Ananta DSL v2 over the finite desktop pointer states before packaging."""

import json
from pathlib import Path

from jsonschema import Draft7Validator

from agent.services.heuristic_runtime.decision_context import DecisionContext
from agent.services.heuristic_runtime.dsl.evaluator import DslEvaluator
from agent.services.heuristic_runtime.dsl.security import check_dsl_capabilities
from agent.services.heuristic_runtime.dsl.validator import DslValidator

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
MODES = ("play", "follow", "predict", "lurk", "still")
STATES = ("idle", "moving", "steady")
EXPLORE_STATES = ("open", "edge", "revisit")


def compile_motion() -> dict:
    schema = Draft7Validator(json.loads((ROOT / "schemas/heuristic/heuristic_dsl.v2.json").read_text()))
    rules = json.loads((HERE / "motion-rules.json").read_text())
    for rule in rules:
        schema.validate(rule)
        if not DslValidator().validate(rule).passed or not check_dsl_capabilities(rule).passed:
            raise ValueError("Invalid desktop motion rule")
    backend = DslEvaluator()
    table = {}
    for mode in (*MODES, "explore"):
        for state in EXPLORE_STATES if mode == "explore" else STATES:
            context = DecisionContext(source_surface="windows_snake", active_panel=mode, policy_state=state)
            matches = [result.action for rule in rules if (result := backend.evaluate(rule, context)).matched]
            if len(matches) != 1:
                raise ValueError(f"{mode}/{state}: expected exactly one motion decision")
            table[f"{mode}/{state}"] = matches[0]
    active = ROOT / "heuristics/active/tui_snake"
    follow = json.loads((active / "snake-follow-default-v1.json").read_text())["parameters"]
    lurk = json.loads((active / "snake-lurk-default-v1.json").read_text())["parameters"]
    return {"actions": table, **follow, **lurk}


if __name__ == "__main__":
    (HERE / "motion-table.json").write_text(json.dumps(compile_motion(), indent=2, sort_keys=True) + "\n")
