import base64
import io
import shutil

import pytest
from PIL import Image

from desktop.windows import meet_participant as meet


def test_only_owned_active_link():
    data = dict(signedIn=True, links={"Ananta": "private"}, rooms=[dict(roomId="private")],
                connections=[dict(roomId="private", state="online")])
    assert meet.active_room(data, "Ananta") == "private"
    for change in (dict(signedIn=False), dict(rooms=[]), dict(links={}), dict(connections=[]),
                   dict(connections=[dict(roomId="other", state="online")]),
                   dict(connections=[dict(roomId="private", state="offline")])):
        with pytest.raises(PermissionError):
            meet.active_room({**data, **change}, "Ananta")
    with pytest.raises(PermissionError):
        meet.active_room(data, "Luna")


@pytest.mark.parametrize("size,format", [((640, 360), "JPEG"), ((640, 360), "PNG"), ((320, 180), "JPEG")])
def test_screen_contract(size, format):
    data = io.BytesIO()
    Image.new("RGB", size).save(data, format)
    encoded = base64.b64encode(data.getvalue()).decode()
    if size == (640, 360) and format == "JPEG":
        assert meet.jpeg(encoded) == encoded
    else:
        with pytest.raises(ValueError):
            meet.jpeg(encoded)


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="WSL video encoder required")
@pytest.mark.parametrize("role", meet.ROLES)
def test_avatar(role):
    clip = meet.video(role)
    assert clip["classification"] == "synthetic"
    assert clip["repeatMode"] == "loop"
    assert 2 <= clip["frames"] <= 120
    assert len(base64.b64decode(clip["mp4"])) < 1500000
