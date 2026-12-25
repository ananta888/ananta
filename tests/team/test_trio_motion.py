"""Contract between the Ananta heuristic runtime and the packaged WPF motion table."""

import json

from desktop.windows.compile_motion import EXPLORE_STATES, HERE, MODES, STATES, compile_motion


def test_packaged_table_matches_current_heuristics():
    compiled = compile_motion()
    assert json.loads((HERE / "motion-table.json").read_text()) == compiled
    assert set(compiled["actions"]) == {f"{mode}/{state}" for mode in MODES for state in STATES} | {
        f"explore/{state}" for state in EXPLORE_STATES
    }
    assert 0 < compiled["speed_factor"] <= 1
    assert compiled["linger_distance"] >= compiled["follow_distance"]


def test_prediction_requires_a_steady_pointer():
    table = compile_motion()["actions"]
    assert table["predict/steady"]["kind"] == "fast_target"
    assert table["predict/moving"]["kind"] == "smooth_follow"
    assert table["predict/idle"]["kind"] == "lurk_near"
    assert all(table[f"still/{state}"]["kind"] == "no_action" for state in STATES)
    assert all(table[f"lurk/{state}"]["kind"] == "lurk_near" for state in STATES)


def test_exploration_slows_down_near_edges_and_leaves_visited_cells():
    table = compile_motion()["actions"]
    assert table["explore/edge"]["kind"] == "lurk_near"
    assert table["explore/edge"]["max_step"] < table["explore/open"]["max_step"] < table["explore/revisit"]["max_step"]
