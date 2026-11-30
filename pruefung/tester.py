"""Tester-Rundgang: Bildschirm für Bildschirm wie ein Nutzer (Viewport statt ganze Seite). python3 tester.py [seiten]"""
import sys
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
SEITEN = sys.argv[1].split(",") if len(sys.argv) > 1 else [
    "/", "/termine", "/aufgaben", "/noten", "/fortschritt", "/faecher", "/work-station", "/karteikarten", "/notizen",
    "/pdf-reader", "/lernraum", "/dateiablage", "/literaturverwaltung", "/transkription", "/chat", "/textverarbeitung",
    "/tabellen", "/praesentationen", "/mindmap", "/whiteboard", "/einstellungen", "/einstellungen/personalisierung"]
H = 900
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite, h in ((1440, 900), (390, 844)):
            ctx = kontext(b, breite); pg = ctx.new_page()
            pg.set_viewport_size({"width": breite, "height": h})
            for s in SEITEN:
                name = (s.strip("/") or "hub").replace("/", "-")
                pg.goto(BASIS + s, wait_until="load"); pg.wait_for_timeout(2200)
                k = pg.locator("button", has_text="Ablehnen")
                if k.count(): k.first.click(); pg.wait_for_timeout(200)
                hoehe = pg.evaluate("document.scrollingElement.scrollHeight")
                for i in range(min(3, max(1, -(-hoehe // h)))):
                    pg.evaluate(f"window.scrollTo(0, {i * (h - 120)})"); pg.wait_for_timeout(900)
                    pg.screenshot(path=f"bilder/tester/{name}-{dt}-{breite}-{i}.png")
            ctx.close()
