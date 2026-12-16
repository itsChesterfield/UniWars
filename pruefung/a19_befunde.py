"""Kleine Befunde: Wochenblatt-Stunden, Nachfrage in der Lernrunde."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
P = os.environ.get("PREFIX", "nachher")
D = "/home/claude/pruefung/bilder/a19"
with sync_playwright() as p:
    b = p.chromium.launch()
    for thema in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={thema}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{thema.lower()}-{breite}"
            ctx = kontext(b, breite); pg = ctx.new_page()
            pg.goto(BASIS + "/fortschritt", wait_until="load"); pg.wait_for_timeout(1800)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click()
            txt = pg.locator("main").inner_text()
            import re
            print(tag, "Stunden:", sorted(set(re.findall(r"\d+(?:,\d)? h(?: \d+ min)?|\d+ min", txt)))[:8])
            pg.screenshot(path=f"{D}/{P}-fortschritt-{tag}.png", full_page=False)
            pg.goto(BASIS + "/karteikarten/lernen", wait_until="load"); pg.wait_for_timeout(1800)
            print(tag, "Nachfrage in Lernrunde:", pg.locator("text=geschrieben?").count())
            pg.screenshot(path=f"{D}/{P}-lernrunde-{tag}.png")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
