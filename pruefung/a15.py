"""Aufgabe 15 Karteikarten: Fotos mit Aktionen. A15_SEITE=/karteikarten A15_THEMA=DUNKEL A15_BREITE=1440 A15_NAME=x A15_SCHRITTE='klick:sel;warte:500;foto' python3 a15.py"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
SEITE = os.environ.get("A15_SEITE", "/karteikarten"); THEMA = os.environ.get("A15_THEMA", "DUNKEL")
BREITE = int(os.environ.get("A15_BREITE", "1440")); NAME = os.environ.get("A15_NAME", "x")
SCHRITTE = os.environ.get("A15_SCHRITTE", "foto")
GANZ = os.environ.get("A15_GANZ", "1") == "1"
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=voll"); mock("/__kk?w=viel")
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE); pg = ctx.new_page(); f = []
    pg.on("pageerror", lambda e: f.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "PostHog" not in m.text and "WebSocket" not in m.text and f.append(m.text[:200]))
    pg.goto(BASIS + SEITE, wait_until="load"); pg.wait_for_timeout(1800)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    n = 0
    for s in SCHRITTE.split(";"):
        art, _, arg = s.partition(":")
        if art == "klick": pg.locator(arg).first.click()
        elif art == "taste": pg.keyboard.press(arg)
        elif art == "tippe": pg.keyboard.type(arg)
        elif art == "warte": pg.wait_for_timeout(int(arg))
        elif art == "js": pg.evaluate(arg)
        elif art == "foto":
            n += 1; pg.screenshot(path=f"/home/claude/pruefung/bilder/a15/{NAME}-{n}.png", full_page=GANZ)
        elif art == "serie":
            # Bilderfolge: serie:anzahl:abstand_ms nach dem vorigen Schritt
            anz, ab = map(int, arg.split(":"))
            for i in range(anz):
                pg.screenshot(path=f"/home/claude/pruefung/bilder/a15/{NAME}-serie-{i:02d}.png"); pg.wait_for_timeout(ab)
    if f: print("FEHLER", f[:3])
    b.close()
print("ok")
