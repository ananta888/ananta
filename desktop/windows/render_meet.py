"""Render the three fixed Meet animation loops offline."""
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent


def render(role):
    frames = []
    from PIL import Image, ImageFilter

    palette = {"Ananta": (19, 107, 125), "Luna": (90, 68, 142), "Infinity": (16, 113, 90)}
    base = Image.new("RGB", (256, 256))
    for y in range(256):
        for x in range(256):
            glow = max(0, 1 - ((x-125)/185)**2 - ((y-110)/172)**2)**2
            base.putpixel((x, y), tuple(round(b + glow*c) for b, c in zip((4, 12, 24), palette[role])))
    path = HERE / "assets" / role / "idle"
    sprites = [Image.open(file).convert("RGBA") for file in sorted(path.glob("*.png"))]
    boxes = [im.getbbox() for im in sprites]
    left, top = min(b[0] for b in boxes), min(b[1] for b in boxes)
    right, bottom = max(b[2] for b in boxes), max(b[3] for b in boxes)
    scale = 234 / max(right-left, bottom-top)
    w, h = round((right-left)*scale), round((bottom-top)*scale)
    for sprite in sprites:
        art = sprite.crop((left, top, right, bottom)).resize((w,h), Image.Resampling.LANCZOS)
        frame = base.copy()
        at = ((256-w)//2, (256-h)//2)
        shadow = Image.new("L", frame.size)
        shadow.paste(art.getchannel("A"), (at[0], at[1]+6))
        frame.paste((1, 7, 18), mask=shadow.filter(ImageFilter.GaussianBlur(7)))
        frame.paste(art, at, art)
        frames.extend([frame.tobytes()] * 3)
    if not 2 <= len(frames) <= 120:
        raise ValueError("frames")
    data = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "rawvideo", "-s", "256x256", "-pix_fmt", "rgb24", "-r", "12",
         "-i", "pipe:0", "-an", "-c:v", "libx264", "-threads", "1", "-crf", "12", "-profile:v", "baseline", "-pix_fmt", "yuv420p",
         "-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"],
        input=b"".join(frames), capture_output=True, timeout=12, check=True).stdout
    (HERE / "assets" / role / "meet.mp4").write_bytes(data)


if __name__ == "__main__":
    for role in ("Ananta", "Luna", "Infinity"):
        render(role)
