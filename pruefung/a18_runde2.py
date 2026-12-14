"""Runde 15.12.: FEA-153/183 Nachfrage weg (dunkel), FEA-157 Speichern leise, FEA-186 Fachfarbe Mindmap,
FEA-187 Schalter und Doppelklick, FEA-155 PDF hochladen. Fotos 1440 und 390, hell und dunkel."""
import json, os
from playwright.sync_api import sync_playwright
from audit import BASIS, COOKIE, mock, B, pruefen
D = "/home/claude/pruefung/bilder/a18r2"; os.makedirs(D, exist_ok=True)
TIMER = {"modus": "kurz", "erledigteRunden": 1, "laeuft": False, "endetUm": None, "restMs": 300000, "dauerMs": 300000, "fokusStart": None,
         "fachId": None, "einstellungen": {"fokus": 25, "kurzePause": 5, "langePause": 15, "runden": 4, "ton": False},
         "aufgabe": {"typ": "todo", "id": "t4", "titel": "Projekt Management"}, "frage": {"typ": "todo", "id": "t4", "titel": "Projekt Management"},
         "flow": False, "flowAb": None, "ziel": None, "zielFrage": None}
def seite(b, w, th):
    mock(f"/__theme?w={th}"); mock("/__modus?w=voll")
    ctx = b.new_context(viewport={"width": w, "height": 900 if w > 500 else 844}, is_mobile=w < 500, has_touch=w < 500)
    ctx.add_cookies([{"name": "sb-127-auth-token", "value": COOKIE, "url": BASIS}])
    pg = ctx.new_page(); pg.fehler = []; pg.on("pageerror", lambda e: pg.fehler.append(str(e)))
    return ctx, pg
def los(pg, pfad):
    pg.goto(BASIS + pfad, wait_until="load"); pg.wait_for_timeout(1800)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("DUNKEL", "HELL"):
        for w in (1440, 390):
            t = f"{th.lower()}-{w}"
            # 1 Fokus-Nachfrage
            ctx, pg = seite(b, w, th); los(pg, "/")
            pg.evaluate(f"localStorage.setItem('uniwars-ws-timer-v1', {json.dumps(json.dumps(TIMER))}); window.dispatchEvent(new StorageEvent('storage', {{key: 'uniwars-ws-timer-v1'}}))")
            pg.reload(wait_until="load"); pg.wait_for_timeout(1500)
            da = pg.locator(".fokus-frage").count()
            if da:
                pg.screenshot(path=f"{D}/fokus-{t}.png")
                pg.locator(".fokus-frage button", has_text="Nein, weiter").click(); pg.wait_for_timeout(400)
            weg = pg.locator(".fokus-frage").count() == 0
            print(t, "Fokus-Frage da", da, "weg nach Klick", weg)
            if not da or not weg: B.append(f"{t}: Fokus-Frage {da} {weg}")
            # 2 PDF hochladen
            los(pg, "/pdf-reader"); k = pg.locator(".pdf-hochladen")
            print(t, "PDF hochladen sichtbar", k.count() and k.is_visible())
            if not (k.count() and k.is_visible()): B.append(f"{t}: kein Knopf PDF hochladen")
            pg.screenshot(path=f"{D}/pdf-liste-{t}.png"); pruefen(pg, f"pdf-liste {t}")
            # 3 Personalisierung
            los(pg, "/einstellungen/personalisierung")
            s = pg.locator("button[aria-label='Klausurphase vorschlagen']")
            print(t, "Schalter", s.count(), s.get_attribute("aria-checked") if s.count() else "-")
            if not s.count(): B.append(f"{t}: Schalter fehlt")
            else:
                s.evaluate("e => e.click()"); pg.wait_for_timeout(500); s.scroll_into_view_if_needed()
                print(t, "Schalter nach Klick", s.get_attribute("aria-checked"))
                pg.screenshot(path=f"{D}/personalisierung-{t}.png")
                s.evaluate("e => e.click()"); pg.wait_for_timeout(300)
            if w == 1440:
                # 4 Mindmap mit Fach f1
                los(pg, "/mindmap/mm1")
                namen = pg.evaluate("[...document.querySelectorAll('.tab-farben .tab-farbe')].map(b => b.title)")
                print(t, "Mindmap-Farben", namen)
                if not namen or namen[0] != "Fach" or "Gold" in namen: B.append(f"{t}: Mindmap-Farben {namen}")
                # 5 Notizen: Speicher-Status
                los(pg, "/notizen?id=no1")
                pg.locator(".md-notiz").click(); pg.keyboard.type(" x"); pg.wait_for_timeout(1500)
                st = pg.evaluate("[...document.querySelectorAll('.speicher-status')].map(e => e.className + ':' + getComputedStyle(e).visibility + ':' + getComputedStyle(e).display)")
                print(t, "Speicher-Status", st)
                if any(":visible:" in x and "fehler" not in x for x in st): B.append(f"{t}: Speicher-Status sichtbar {st}")
                pg.screenshot(path=f"{D}/notiz-{t}.png", clip={"x": 215, "y": 60, "width": 1225, "height": 240})
                # 6 Himmel Doppelklick (nur dunkel)
                if th == "DUNKEL":
                    los(pg, "/karteikarten")
                    d = pg.locator(".kk-ding-wahl").first
                    if d.count():
                        d.dblclick(); pg.wait_for_timeout(2000)
                        print(t, "nach Doppelklick", pg.url)
                        if not pg.url.endswith("/lernen"): B.append(f"{t}: Doppelklick führt nach {pg.url}")
                    else: B.append(f"{t}: kein Stapel im Himmel")
            if pg.fehler: B.append(f"{t} JS: {pg.fehler[:2]}")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
