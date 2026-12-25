import io
import json
from pathlib import Path

import pytest

from desktop.companion.core import DEVICES, ROLES, Grants, handle, receive, transmit


def test_grants_are_isolated_and_fail_closed():
    grants = Grants()
    assert not any(grants.rights.values())
    grants.change("luna", "screen")
    assert grants.permits("luna", "screen")
    assert not grants.permits("ananta", "screen")
    assert not grants.permits("luna", "mouse")
    grants.change("all", "toggle")
    assert not any(grants.rights.values())
    grants.change("all", "toggle")
    assert all(grants.permits(who, cap) for who in ROLES for cap in DEVICES)
    grants.change("ananta", "toggle")
    assert not grants.rights["ananta"] and grants.rights["infinity"]
    grants.change("all", "lock")
    grants.change("all", "lock")
    assert not any(grants.rights.values())
    with pytest.raises(ValueError):
        grants.change("all", "mouse")


@pytest.mark.parametrize("op", DEVICES)
def test_model_cannot_supply_input(op):
    with pytest.raises(ValueError):
        handle({"role": "luna", "op": op, "text": "x", "x": 123}, None, None)


def test_native_framing():
    stream = io.BytesIO()
    for r in ROLES:
        transmit(stream, {"role": r, "message": "Prüfung"})
    stream.seek(0)
    for r in ROLES:
        assert receive(stream) == {"role": r, "message": "Prüfung"}
    assert receive(stream) is None


def test_manifest_no_permanent_web_access():
    path = Path(__file__).resolve().parents[2] / "desktop/firefox/extension/manifest.json"
    manifest = json.loads(path.read_text())
    assert set(manifest["permissions"]) == {"storage", "activeTab", "scripting", "nativeMessaging"}
    assert not manifest.get("host_permissions") and not manifest.get("content_scripts")
    assert set(manifest["commands"]) == {"all", *ROLES}
