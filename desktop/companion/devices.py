"""One visible, locally directed action per approval. No background observers."""

import base64
import io
import sys
import time


def authorize(op):
    if sys.platform == "darwin":
        import Quartz as q

        if op == "screen":
            if not q.CGPreflightScreenCaptureAccess():
                q.CGRequestScreenCaptureAccess()
                raise PermissionError()
        elif not q.AXIsProcessTrustedWithOptions({q.kAXTrustedCheckOptionPrompt: True}):
            raise PermissionError()
    elif sys.platform != "win32":
        raise PermissionError()


def perform(op, box, text):
    if op == "screen":
        from PIL import ImageGrab

        with ImageGrab.grab(bbox=box) as image:
            image.thumbnail((560, 380))
            out = io.BytesIO()
            image.convert("RGB").save(out, format="PNG")
            return {"image": "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()}
    x, y = box[:2]
    if sys.platform == "darwin":
        import Quartz as q

        if op == "mouse":
            for event in (q.kCGEventLeftMouseDown, q.kCGEventLeftMouseUp):
                q.CGEventPost(q.kCGHIDEventTap, q.CGEventCreateMouseEvent(None, event, (x, y), q.kCGMouseButtonLeft))
        if text:
            time.sleep(0.2)
            for char in text:
                for down in (True, False):
                    e = q.CGEventCreateKeyboardEvent(None, 0, down)
                    q.CGEventKeyboardSetUnicodeString(e, len(char.encode("utf-16-le")) // 2, char)
                    q.CGEventPost(q.kCGHIDEventTap, e)
    else:
        import ctypes as c

        u = c.windll.user32
        if op == "mouse":
            if not u.SetCursorPos(x, y):
                raise PermissionError()
            for flag in (2, 4):
                u.mouse_event(flag, 0, 0, 0, 0)
        if text:
            time.sleep(0.2)

            class Key(c.Structure):
                _fields_ = [
                    ("vk", c.c_ushort),
                    ("scan", c.c_ushort),
                    ("flags", c.c_uint),
                    ("time", c.c_uint),
                    ("extra", c.c_size_t),
                ]

            class Data(c.Union):
                _fields_ = [("key", Key), ("pad", c.c_byte * (32 if c.sizeof(c.c_void_p) == 8 else 24))]

            class Input(c.Structure):
                _fields_ = [("kind", c.c_uint), ("data", Data)]

            raw = text.encode("utf-16-le")
            inputs = [
                Input(1, Data(key=Key(0, int.from_bytes(raw[i : i + 2], "little"), flag, 0, 0)))
                for i in range(0, len(raw), 2)
                for flag in (4, 6)
            ]
            batch = (Input * len(inputs))(*inputs)
            if u.SendInput(len(inputs), batch, c.sizeof(Input)) != len(inputs):
                raise PermissionError()
    return {"value": "Einmal ausgeführt"}


def interact(op, role):
    import tkinter as tk
    from tkinter import simpledialog

    if sys.platform == "win32":
        import ctypes

        ctypes.windll.user32.SetProcessDPIAware()
    root = tk.Tk()
    root.withdraw()
    root.attributes("-topmost", True)
    title = "Ananta · " + role.capitalize()
    result = []
    text = ""
    try:
        if op == "keyboard":
            text = simpledialog.askstring(
                title,
                "Text eingeben, danach das Zielfeld selbst anklicken (4 Sekunden). Keine Passwörter.",
                parent=root,
            )
            if not text or len(text) > 240 or not text.isprintable():
                raise PermissionError()
        authorize(op)
        if op == "keyboard":
            root.overrideredirect(True)
            root.geometry("+20+20")
            hint = tk.Label(root, text="", bg="#0b1821", fg="white", padx=18, pady=14)
            hint.pack()

            def countdown(left):
                if not left:
                    result.append((0, 0, 0, 0))
                    root.quit()
                    return
                hint.config(text=f"{title} · Zielfeld anklicken · {left} s · Hier zum Abbrechen klicken")
                root.after(1000, countdown, left - 1)

            hint.bind("<Button-1>", lambda e: root.quit())
            root.bind("<Escape>", lambda e: root.quit())
            root.deiconify()
            countdown(4)
            root.mainloop()
            if not result:
                raise PermissionError()
            root.withdraw()
            root.update()
            return perform(op, result[0], text)
        w, h = root.winfo_screenwidth(), root.winfo_screenheight()
        root.overrideredirect(True)
        root.geometry(f"{w}x{h}+0+0")
        root.attributes("-alpha", 0.24)
        canvas = tk.Canvas(root, bg="#003b33", highlightthickness=0, cursor="crosshair")
        canvas.pack(fill="both", expand=True)
        origin = []

        def rect(e):
            x, y = origin
            return (min(x, e.x), min(y, e.y), max(x, e.x), max(y, e.y))

        def drag(e):
            if origin and op == "screen":
                canvas.delete("frame")
                canvas.create_rectangle(*rect(e), outline="white", width=5, tags="frame")

        def release(e):
            if not origin or not 0 <= e.x < w or not 0 <= e.y < h:
                root.quit()
                return
            x, y, r, b = rect(e)
            if op == "screen" and 12 <= r - x <= 960 and 12 <= b - y <= 640 and (r - x < w or b - y < h):
                result.append((x, y, r, b))
            elif op != "screen" and r - x < 5 and b - y < 5:
                result.append((e.x, e.y, e.x, e.y))
            root.quit()

        canvas.bind("<ButtonPress-1>", lambda e: origin.extend((e.x, e.y)))
        canvas.bind("<B1-Motion>", drag)
        canvas.bind("<ButtonRelease-1>", release)
        root.bind("<Escape>", lambda e: root.quit())
        root.after(30000, root.quit)
        root.deiconify()
        root.focus_force()
        root.mainloop()
    finally:
        root.destroy()
    if not result:
        raise PermissionError()
    time.sleep(0.18)
    return perform(op, result[0], text)


if __name__ == "__main__":
    import json

    try:
        print(json.dumps(interact(sys.argv[1], sys.argv[2])))
    except Exception:
        print(json.dumps({"error": "Abgebrochen oder Systemfreigabe fehlt."}))
