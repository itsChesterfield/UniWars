"""Aufgabe 17, Schritt 4c: Hub anpassen fotografieren. THEMA, BREITE, PREFIX wie a17_freude.py"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
PREFIX = os.environ.get("PREFIX", "4c"); THEMA = os.environ.get("THEMA", "DUNKEL"); BREITE = int(os.environ.get("BREITE", "1440"))
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=voll")
D = "/home/claude/pruefung/bilder/a17"
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{D}/{PREFIX}-vorher.png", full_page=True)
    pg.get_by_role("button", name="Hub anpassen").click(); pg.wait_for_timeout(400)
    pruefen(pg, f"anpassen {BREITE}")
    pg.screenshot(path=f"{D}/{PREFIX}-modus.png", full_page=True)
    pg.get_by_role("switch").nth(1).click(); pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Zuletzt geöffnet nach oben").click(); pg.wait_for_timeout(60)
    pg.screenshot(path=f"{D}/{PREFIX}-umordnen-mitte.png", full_page=True); pg.wait_for_timeout(400)
    pg.get_by_role("button", name="Zuletzt geöffnet nach oben").click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{D}/{PREFIX}-geaendert.png", full_page=True)
    pg.get_by_role("button", name="Fertig").click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{D}/{PREFIX}-nachher.png", full_page=True)
    pg.get_by_role("button", name="Hub anpassen").click(); pg.wait_for_timeout(300)
    pg.get_by_role("button", name="Zurücksetzen").click(); pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{D}/{PREFIX}-zurueck.png", full_page=True)
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B) or "keine Befunde")
