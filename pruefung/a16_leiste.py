"""Aufgabe 16b: Seitenleiste schmal (1100), ausgeklappt (1440) und Handy-Leiste (390), beide Designs, nur sichtbarer Ausschnitt."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "a16b")
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll"); mock("/__leiste?w=auto")
        for breite, seite in ((1100, "/karteikarten"), (1440, "/karteikarten"), (390, "/")):
            ctx = kontext(b, breite); pg = ctx.new_page()
            if breite == 1100: pg.set_viewport_size({"width": 1100, "height": 900})
            pg.goto(BASIS + seite, wait_until="load"); pg.wait_for_timeout(1400)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pruefen(pg, f"{seite} {dt}-{breite}")
            pg.screenshot(path=f"/home/claude/pruefung/bilder/a16/{PREFIX}-leiste-{dt}-{breite}.png")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
