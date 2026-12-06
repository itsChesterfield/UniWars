"""Aufgabe 17, Schritt 5b: Eingabe für alles in der Palette fotografieren (Erkannt, Hinweise, Anlegen, Rückgängig).
python3 a17_palette.py -> bilder/a17/<PREFIX>-palette-*.png; THEMA, BREITE, PREFIX, REDUZIERT=1"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "5b"); THEMA = os.environ.get("THEMA", "DUNKEL"); BREITE = int(os.environ.get("BREITE", "1440"))
REDUZIERT = os.environ.get("REDUZIERT", "0") == "1"
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=voll")
D = "/home/claude/pruefung/bilder/a17"; os.makedirs(D, exist_ok=True)
N = f"{PREFIX}-{THEMA.lower()}-{BREITE}"
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE)
    if REDUZIERT:
        c2 = b.new_context(viewport={"width": BREITE, "height": 900}, reduced_motion="reduce"); c2.add_cookies(ctx.cookies()); ctx = c2
    pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    if BREITE > 760: pg.locator(".kopfleiste").screenshot(path=f"{D}/{N}-kopfleiste.png")
    def oeffnen(per_feld=True):
        if per_feld and BREITE > 760: pg.locator(".eingabe-alles").click()
        else: pg.keyboard.press("Control+k")
        pg.wait_for_selector(".bp-fenster")
    oeffnen()
    pg.wait_for_timeout(16); pg.screenshot(path=f"{D}/{N}-ein-00.png")
    B.append("Eintritt: " + pg.evaluate("[...document.querySelector('.bp-fenster').getAnimations()].map(a=>a.animationName+' '+a.effect.getTiming().duration).join(',') || 'keine'"))
    pg.wait_for_timeout(300)
    for i, t in enumerate(["Klausur Methodenlehre 4.2. 10 c.t. HS 3"]):
        pg.keyboard.type(t, delay=15); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{D}/{N}-erkannt.png")
        B.append("Chips: " + " | ".join(pg.locator(".pe-chip").all_inner_texts()).replace("\n", " "))
        B.append("Hinweis: " + (pg.locator(".pe-hinweis").inner_text() if pg.locator(".pe-hinweis").count() else "-"))
        B.append("Knopf: " + pg.locator("#bp-anlegen").inner_text() + " aktiv=" + str(pg.locator("#bp-anlegen").get_attribute("aria-selected")))
        pg.keyboard.press("Enter")
        for j in range(6): pg.wait_for_timeout(45); pg.screenshot(path=f"{D}/{N}-flug-{j:02d}.png")
        pg.wait_for_timeout(300)
        if pg.locator(".pe-angelegt").count():
            pg.screenshot(path=f"{D}/{N}-angelegt.png")
            B.append("Satz: " + pg.locator(".pe-angelegt").inner_text().replace("\n", " "))
            B.append("Fokus: " + pg.evaluate("document.activeElement && document.activeElement.textContent"))
            pg.locator(".pe-angelegt button").click(); pg.wait_for_timeout(1500)
            B.append("nach Rückgängig sichtbar: " + str(pg.locator(".pe-angelegt").count()))
        else: B.append("kein Satz nach Anlegen; Fehler: " + (pg.locator(".bp-fehler").inner_text() if pg.locator(".bp-fehler").count() else "-"))
    for name, t in [("fachfehlt", "Klausur 4.2. 10 Uhr"), ("termin", "Tutorium Klinische Psychologie morgen 16 c.t. R 2.13"), ("aufgabe", "Folien Methodenlehre lesen übermorgen 14 Uhr"), ("suche", "Kapitel")]:
        oeffnen(False); pg.keyboard.type(t, delay=5); pg.wait_for_timeout(700)
        pg.locator(".bp-fenster").screenshot(path=f"{D}/{N}-{name}.png")
        B.append(f"{name}: " + (" | ".join(pg.locator(".pe-chip").all_inner_texts()).replace("\n", " ") or "kein Erkannt") + " / " + (pg.locator(".pe-hinweis").inner_text() if pg.locator(".pe-hinweis").count() else "-") + " / Knopf aus=" + str(pg.locator("#bp-anlegen").is_disabled() if pg.locator("#bp-anlegen").count() else "-"))
        if name == "termin":
            pg.keyboard.press("Enter"); pg.wait_for_timeout(300); pg.screenshot(path=f"{D}/{N}-termin-angelegt.png"); pg.wait_for_timeout(1500)
            B.append("Termin angelegt: " + (pg.locator(".pe-angelegt").inner_text().replace("\n", " ") if pg.locator(".pe-angelegt").count() else "nein"))
        else:
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B) or "keine Befunde")
