"""Offline checks for the fixed media allowlist and microphone endpoint detection."""
from pathlib import Path

import pytest

from desktop.companion.live_voice import utterance
from desktop.windows.meet_participant import ROLES, video


def test_bundled_clips_match_meet_renderer():
    patch = (Path(__file__).parents[2] / "desktop/windows/meet-trio.patch").read_text()
    hashes = {video(role)["sha256"] for role in ROLES}
    assert len(hashes) == 3
    assert all(digest in patch for digest in hashes)
    with pytest.raises(ValueError):
        video("../Ananta")


def test_silence_never_submits():
    pytest.importorskip("numpy")
    assert utterance([bytes(1600)] * 90) == b""


def test_keep_lead_in_and_stop_at_pause():
    pytest.importorskip("numpy")
    silent = bytes(1600)
    speech = b"\x00\x08" * 800
    assert utterance([silent] * 20 + [speech] * 10 + [silent] * 30 + [speech] * 7) == (
        silent * 4 + speech * 10 + silent * 12
    )
