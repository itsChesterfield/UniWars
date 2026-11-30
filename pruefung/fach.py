"""Fach-Menü (Schritt 1) und Bereichsformen (Schritt 2). PREFIX=vor|nach python3 fach.py"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "nach")
NUR = os.environ.get("NUR", "")
SEITEN = ["mindmap", "karteikarten", "noten", "praesentationen", "literaturverwaltung", "transkription", "termine"]
def bild(pg, n, voll=True):
    pg.screenshot(path=f"/home/claude/pruefung/bilder/{PREFIX}-fach-{n}.png", full_page=voll)
def banner(pg):
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}")
        for breite in (1440, 390):
            tag = f"{dt}-{breite}"
            if NUR and NUR not in tag: continue
            mock("/__modus?w=voll")
            ctx = kontext(b, breite); pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            pg.on("dialog", lambda d: d.dismiss())
            for s in SEITEN:
                pg.goto(f"{BASIS}/{s}", wait_until="load"); pg.wait_for_timeout(1100); banner(pg)
                pruefen(pg, f"{s} {tag}")
                bild(pg, f"{s}-{tag}")
            # Schritt 1: Menü öffnen, Fach wählen, Bereich wechseln
            k = pg.locator(".fach-menue > button")
            if PREFIX != "vor":
                pg.goto(f"{BASIS}/mindmap", wait_until="load"); pg.wait_for_timeout(1000)
                if not k.count(): B.append(f"FACHMENUE {tag}: fehlt")
                else:
                    k.first.click(); pg.wait_for_timeout(300)
                    pruefen(pg, f"fachmenue offen {tag}"); bild(pg, f"menue-offen-{tag}", voll=False)
                    pg.locator("dialog.drei-punkte-menue[open] [role=menuitemradio]", has_text="Methodenlehre").click(); pg.wait_for_timeout(400)
                    if "fachId=f2" not in pg.url: B.append(f"FACHMENUE {tag}: Adresse {pg.url}")
                    bild(pg, f"menue-gewaehlt-{tag}", voll=False)
                    pg.goto(f"{BASIS}/karteikarten", wait_until="load"); pg.wait_for_timeout(1100)
                    if "fachId=f2" not in pg.url: B.append(f"FACHMENUE {tag}: nicht mitgenommen ({pg.url})")
                    if pg.locator(".fach-menue > button").inner_text().strip().find("Methodenlehre") < 0: B.append(f"FACHMENUE {tag}: Knopf zeigt kein Fach")
                    bild(pg, f"karteikarten-gefiltert-{tag}")
                    pg.goto(f"{BASIS}/", wait_until="load"); pg.wait_for_timeout(900)
                    if "fachId" in pg.url: B.append(f"FACHMENUE {tag}: Hub gefiltert")
                    pg.goto(f"{BASIS}/noten", wait_until="load"); pg.wait_for_timeout(1000)
                    bild(pg, f"noten-gefiltert-{tag}")
                    pg.locator(".fach-menue > button").first.click(); pg.wait_for_timeout(300)
                    pg.locator("dialog.drei-punkte-menue[open] [role=menuitemradio]", has_text="Alle Fächer").click(); pg.wait_for_timeout(400)
                    pg.goto(f"{BASIS}/mindmap", wait_until="load"); pg.wait_for_timeout(900)
                    if "fachId" in pg.url: B.append(f"FACHMENUE {tag}: Alle Fächer nicht gemerkt")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
print("\n".join(B) or "keine Befunde")
