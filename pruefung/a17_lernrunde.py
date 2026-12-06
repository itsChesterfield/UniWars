"""Aufgabe 17, Schritt 6: Lernrunde fotografieren (Kopf mit Fokus, Antwort mit Quelle, Bewertungen, Abschluss).
python3 a17_lernrunde.py -> bilder/a17/<PREFIX>-lr-*.png; THEMA, BREITE, PREFIX, REDUZIERT=1, SEITE (Standard /karteikarten/k1/lernen)"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "6"); THEMA = os.environ.get("THEMA", "DUNKEL"); BREITE = int(os.environ.get("BREITE", "1440"))
REDUZIERT = os.environ.get("REDUZIERT", "0") == "1"; SEITE = os.environ.get("SEITE", "/karteikarten/k1/lernen")
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=voll")
D = "/home/claude/pruefung/bilder/a17"; os.makedirs(D, exist_ok=True)
N = f"{PREFIX}-{THEMA.lower()}-{BREITE}"
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, BREITE)
    if REDUZIERT:
        c2 = b.new_context(viewport={"width": BREITE, "height": 900}, reduced_motion="reduce"); c2.add_cookies(ctx.cookies()); ctx = c2
    pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    pg.clock.install(time="2026-12-06T18:00:00+01:00")
    pg.goto(BASIS + SEITE, wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    pg.clock.run_for(130_000); pg.wait_for_timeout(300)
    B.append("Kopf: " + pg.locator(".kk-runde-titel").inner_text().replace("\n", " "))
    pg.screenshot(path=f"{D}/{N}-lr-frage.png")
    wertung = os.environ.get("WERTUNG", "3,4,2").split(",")
    for i in range(8):
        if not pg.locator(".kk-aufdecken, .kk-bewert").count(): break
        pg.keyboard.press("Space"); pg.wait_for_timeout(500)
        if i == 0:
            pg.screenshot(path=f"{D}/{N}-lr-antwort.png")
            B.append("Bewertungen: " + " | ".join(x.replace("\n", " ") for x in pg.locator(".kk-bewert").all_inner_texts()))
            B.append("Quelle: " + (pg.locator(".rg-quelle").inner_text() if pg.locator(".rg-quelle").count() else "-"))
        pg.keyboard.press(wertung[i % len(wertung)]); pg.wait_for_timeout(900)
    pg.wait_for_timeout(16)
    for j in range(10): pg.screenshot(path=f"{D}/{N}-lr-ende-{j:02d}.png"); pg.wait_for_timeout(120 if j < 6 else 400)
    if pg.locator(".rg-ende").count():
        B.append("Ende: " + pg.locator(".rg-ende").inner_text().replace("\n", " | ")[:400])
        B.append("Animationen: " + pg.evaluate("[...document.querySelectorAll('.rg-ende *')].flatMap(e=>e.getAnimations({subtree:false})).map(a=>a.animationName+' '+a.effect.getTiming().duration+'/'+a.effect.getTiming().delay).join(', ')"))
    else: B.append("kein Abschluss")
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B) or "keine Befunde")
