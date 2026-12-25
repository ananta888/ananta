"""Interactive Windows controller. No autostart, no public listener, no background Serve configuration."""

import ctypes
import json
import subprocess
import threading
import time
import tkinter as tk
from pathlib import Path

import qrcode
from devices import perform
from host import hub
from mobile_session import Pair, app_for
from PIL import ImageTk
from waitress import create_server

TS = Path("C:/Program Files/Tailscale/tailscale.exe")
FLAGS = subprocess.CREATE_NO_WINDOW


def tailnet():
    status = json.loads(subprocess.check_output([TS, "status", "--json"], timeout=5, creationflags=FLAGS))
    if status["BackendState"] != "Running":
        raise ValueError()
    phones = [p for p in status["Peer"].values() if p["OS"] == "android"]
    if len(phones) != 1:
        raise ValueError()

    def ip(node):
        return next(v for v in node["TailscaleIPs"] if "." in v)

    return ip(status["Self"]), ip(phones[0]), phones[0]["HostName"], phones[0]["Online"]


class Controller:
    current = None
    proxy = None
    server = None

    def __init__(self):
        root = self.root = tk.Tk()
        root.title("Ananta · Handy koppeln")
        root.configure(bg="#0b1c25", padx=20, pady=16)
        self.label("ANANTA   /   MOBIL", 16)
        self.info = self.label("Tailscale auf dem Handy öffnen. Dann Kopplung starten.")
        self.qr = self.label("")
        self.start = self.button(root, "Handy koppeln", self.begin)
        self.label("Freigaben pro Schlange  ·  Bild für Klick und Text erforderlich")
        table = tk.Frame(root, bg="#0b1c25")
        table.pack()
        self.toggles = {}
        for i, r in enumerate(("luna", "ananta", "infinity")):
            for j, (op, label) in enumerate(
                zip(("toggle", "screen", "mouse", "keyboard"), (r.capitalize() + " · alle", "Bild", "Maus", "Tasten"))
            ):
                b = tk.Button(
                    table,
                    text=label,
                    font=("Segoe UI", 10),
                    width=14 if not j else 9,
                    relief="flat",
                    command=lambda r=r, op=op: self.change(r, op),
                )
                b.grid(row=i, column=j, padx=3, pady=3)
                self.toggles[r, op] = b
        self.master = self.button(root, "Alle freigeben", lambda: self.change("all", "toggle"))
        self.button(root, "Verbindung beenden und sperren", self.stop, "#893b40")
        self.label("Einmal-QR · 5 Minuten gültig · Sitzung maximal 8 Stunden")
        root.protocol("WM_DELETE_WINDOW", self.close)
        self.refresh()
        root.mainloop()

    def label(self, text="", size=10):
        b = tk.Label(self.root, text=text, wraplength=458, font=("Segoe UI", size), fg="#ade9d8", bg="#0b1c25")
        b.pack(pady=5)
        return b

    def button(self, parent, text, command, color="#16574e"):
        b = tk.Button(
            parent, text=text, command=command, fg="white", bg=color, relief="flat", font=("Segoe UI", 11), pady=6
        )
        b.pack(fill="x", pady=4)
        return b

    def begin(self):
        try:
            laptop, phone, self.device, online = tailnet()
            if not online:
                self.info.config(text=self.device + " ist offline. Tailscale am Handy einschalten und erneut starten.")
                return
            self.current = Pair(laptop + ":9486", phone)
            self.server = create_server(
                app_for(self.current, perform, hub),
                host="127.0.0.1",
                port=0,
                clear_untrusted_proxy_headers=False,
                max_request_body_size=2100000,
                inbuf_overflow=2200000,
                outbuf_overflow=20000000,
                threads=4,
            )
            threading.Thread(target=self.server.run, daemon=True).start()
            self.proxy = subprocess.Popen(
                [TS, "serve", "--http=9486", "http://127.0.0.1:" + str(self.server.effective_port)],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=FLAGS,
            )
            link = "http://" + self.current.address + "/#" + self.current.pin
            code = qrcode.QRCode(box_size=5, border=4)
            code.add_data(link)
            self.photo = ImageTk.PhotoImage(code.make_image().convert("RGB"))
            self.qr.configure(image=self.photo)
            self.info.config(text=self.device + " · QR mit der Handykamera scannen. Nur im privaten Tailscale-Netz.")
        except Exception:
            self.stop()
            self.info.config(
                text="Tailscale und genau ein registriertes Android-Handy erforderlich. Verbindung prüfen."
            )

    def change(self, role, action):
        if self.current:
            self.current.change(role, action)
        self.paint()

    def paint(self):
        ready = bool(self.current and self.current.token)
        rights = self.current.grants.rights if ready else {}
        for (r, cap), btn in self.toggles.items():
            active = bool(rights.get(r)) if cap == "toggle" else cap in rights.get(r, ())
            btn.config(
                bg="#64e3af" if active else "#243e49",
                fg="#062021" if active else "white",
                state="normal" if ready else "disabled",
            )
        self.master.config(
            text="Alle sperren" if any(rights.values()) else "Alle freigeben", state="normal" if ready else "disabled"
        )
        self.start.config(state="disabled" if self.current else "normal")

    def refresh(self):
        if self.current:
            now = time.monotonic()
            if self.proxy.poll() is not None:
                self.stop()
                self.info.config(text="Tailscale Serve nicht verfügbar. Freigabe und Port 9486 prüfen.")
            elif now >= self.current.until:
                self.stop()
            elif self.current.token:
                self.qr.configure(image="")
                self.photo = None
                self.info.config(
                    text=self.device + " gekoppelt · letzter Kontakt vor " + str(int(now - self.current.last)) + " s"
                )
        self.paint()
        self.root.after(500, self.refresh)

    def stop(self):
        if self.current:
            self.current.stop()
        self.current = None
        self.qr.configure(image="")
        self.photo = None
        if self.proxy and self.proxy.poll() is None:
            self.proxy.terminate()
        if self.server:
            self.server.close()
        self.server = None
        self.info.config(text="Getrennt · alle Rechte gesperrt")
        self.paint()

    def close(self):
        self.stop()
        self.root.destroy()


if __name__ == "__main__":
    ctypes.windll.user32.SetProcessDPIAware()
    Controller()
