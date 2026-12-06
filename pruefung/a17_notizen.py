"""Aufgabe 17, Schritt 7a: Notizen fotografieren (Lesefläche dunkel und hell, Markierung, Auswahl-Leiste, Karte daraus).
python3 a17_notizen.py -> bilder/a17/<PREFIX>-nz-*.png; THEMA, BREITE, PREFIX"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "7a"); THEMA = os.environ.get("THEMA", "DUNKEL"); BREITE = int(os.environ.get("BREITE", "1440"))
mock(f"/__theme?w={THEMA}"); mock("/__modus?w=voll")
D = "/home/claude/pruefung/bilder/a17"; N = f"{PREFIX}-{THEMA.lower()}-{BREITE}"
AUSWAHL = """(() => { const p = document.querySelector('.md-notiz p'); const r = document.createRange(); const t = document.createTreeWalker(p, NodeFilter.SHOW_TEXT).nextNode();
  r.setStart(t, 0); r.setEnd(t, Math.min(t.length, 30)); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return r.toString(); })()"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = kontext(b, BREITE).new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    pg.goto(BASIS + "/notizen?id=no1", wait_until="load"); pg.wait_for_timeout(1800)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    B.append("Wahl sichtbar: " + str(pg.locator(".lf-wahl").is_visible()))
    pg.screenshot(path=f"{D}/{N}-nz-dunkel.png")
    if pg.locator(".lf-wahl").is_visible():
        pg.locator(".lf-wahl button", has_text="Hell").click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{D}/{N}-nz-hell.png")
    pg.locator(".md-notiz").click(); pg.wait_for_timeout(100)
    B.append("Auswahl: " + pg.evaluate(AUSWAHL)); pg.wait_for_timeout(500)
    B.append("Leiste: " + (pg.locator(".al-leiste").inner_text().replace("\n", " | ") if pg.locator(".al-leiste").is_visible() else "unsichtbar"))
    pg.screenshot(path=f"{D}/{N}-nz-leiste.png")
    pg.locator(".al-knopf", has_text="Markieren").click(); pg.wait_for_timeout(300)
    B.append("mark: " + str(pg.locator(".md-notiz mark").count()) + " " + pg.evaluate("(() => { const m = document.querySelector('.md-notiz mark'); return m ? getComputedStyle(m).boxShadow + ' bg=' + getComputedStyle(m).backgroundColor : '-'; })()"))
    pg.evaluate(AUSWAHL); pg.wait_for_timeout(400)
    kd = pg.locator(".al-knopf", has_text="Karte daraus")
    if kd.count(): kd.click(); pg.wait_for_timeout(1500)
    else: B.append("kein Knopf Karte daraus")
    B.append("Satz: " + (pg.locator(".al-satz").inner_text().replace("\n", " ") if pg.locator(".al-satz").count() else "-"))
    pg.screenshot(path=f"{D}/{N}-nz-karte.png")
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B))
