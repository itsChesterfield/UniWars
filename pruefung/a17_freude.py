"""Aufgabe 17, Schritt 4: Freude-Momente fotografieren. A17_UHR=2026-12-06T17:30 setzt die Uhr im Browser (freier Abend).
python3 a17_freude.py  -> bilder/a17/<PREFIX>-<name>-<n>.png"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "4a"); THEMA = os.environ.get("THEMA", "DUNKEL"); BREITE = int(os.environ.get("BREITE", "1440"))
REDUZIERT = os.environ.get("REDUZIERT", "0") == "1"
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=" + os.environ.get("MODUS", "voll"))
D = "/home/claude/pruefung/bilder/a17"
def serie(pg, name, n, abstand, sel=None):
    for i in range(n):
        ziel = pg.locator(sel).first if sel else pg
        ziel.screenshot(path=f"{D}/{PREFIX}-{name}-{i:02d}.png"); pg.wait_for_timeout(abstand)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE)
    if REDUZIERT: ctx = b.new_context(viewport={"width": BREITE, "height": 900}, reduced_motion="reduce"); ctx.add_cookies(kontext(b, BREITE).cookies())
    pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    if os.environ.get("A17_UHR"): pg.clock.install(time=os.environ["A17_UHR"] + ":00+01:00")
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{D}/{PREFIX}-start.png", full_page=True)
    h = pg.locator(".tisch-danach .tisch-haken")
    if h.count():
        h.first.focus(); pg.keyboard.press("Enter")
        serie(pg, "erledigt", 16, 70, ".tisch-danach")
        pg.wait_for_timeout(300); pg.locator(".tisch-danach").screenshot(path=f"{D}/{PREFIX}-erledigt-rueck.png")
        B.append("Fokus nach Abhaken: " + pg.evaluate("document.activeElement && document.activeElement.textContent"))
        r = pg.locator(".tisch-rueck button")
        if r.count(): r.first.click(); pg.wait_for_timeout(1200); pg.locator(".tisch-danach").screenshot(path=f"{D}/{PREFIX}-erledigt-zurueck.png")
    else: B.append("keine abhakbare Zeile in Danach heute")
    a = pg.locator(".tisch-jetzt button", has_text="Als abgegeben markieren")
    if not a.count(): a = pg.locator(".tisch-jetzt button", has_text="Erledigt")
    if a.count():
        a.first.click(); serie(pg, "abgabe", 8, 80, ".tisch-jetzt")
        pg.wait_for_timeout(400); pg.locator(".tisch-jetzt").screenshot(path=f"{D}/{PREFIX}-abgabe-satz.png")
    else: B.append("Jetzt dran ohne Abgabe-Knopf")
    if os.environ.get("A17_UHR"):
        pg.evaluate("localStorage.removeItem('universe-freier-abend')"); pg.reload(wait_until="load"); pg.wait_for_timeout(100)
        serie(pg, "abend", 6, 60, ".tisch-tag")
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B) or "keine Befunde")
# 4b: Einplanen und Bestanden
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    mock(f"/__theme?w={THEMA}")
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    e = pg.locator(".tisch-einplanen", has_text="Einplanen")
    if e.count():
        e.first.click(); serie(pg, "einplanen", 6, 50, ".tisch-raster")
        pg.wait_for_timeout(600); pg.locator(".tisch-raster").screenshot(path=f"{D}/{PREFIX}-einplanen-fertig.png")
        z = pg.locator(".tisch-einplanen", has_text="Rückgängig")
        if z.count(): z.first.click(); pg.wait_for_timeout(900); pg.locator(".tisch-raster").screenshot(path=f"{D}/{PREFIX}-einplanen-zurueck.png")
        else: B.append("kein Rückgängig nach Einplanen")
    else: B.append("kein Einplanen")
    pg.locator(".tisch-lernstand").scroll_into_view_if_needed()
    pg.locator(".tisch-lernstand").screenshot(path=f"{D}/{PREFIX}-ergebnis.png")
    k = pg.locator(".tisch-ergebnis button", has_text="Bestanden")
    if k.count():
        k.first.click(); pg.wait_for_selector(".tisch-bestanden", timeout=5000); serie(pg, "bestanden", 10, 120, ".tisch-lernstand")
        pg.wait_for_timeout(7500); pg.locator(".tisch-lernstand").screenshot(path=f"{D}/{PREFIX}-bestanden-liste.png")
    else: B.append("keine Ergebnis-Abfrage")
    if f: B.append(f"JS 4b: {f[:2]}")
    b.close()
print("\n".join(B) or "keine Befunde")
