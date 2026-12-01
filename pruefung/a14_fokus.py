"""Aufgabe 14 Fokus-Ritual: Ziel, laufende Runde (gedimmt), Rückfrage, Flug in „Heute“. Bilderfolge in bilder/a14/fokus-*.png"""
import os, json
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
D = "/home/claude/pruefung/bilder/a14"
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{dt}-{breite}"; ctx = kontext(b, breite); pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/work-station", wait_until="load"); pg.wait_for_timeout(1200)
            pg.evaluate("localStorage.removeItem('uniwars-ws-timer-v1'); Object.keys(localStorage).filter(k=>k.startsWith('universe-ws-runden')).forEach(k=>localStorage.removeItem(k))")
            pg.reload(wait_until="load"); pg.wait_for_timeout(1200)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.locator(".ws-feld input").fill("Kapitel 3 bis Seite 48 lesen")
            pg.screenshot(path=f"{D}/fokus-1-ziel-{tag}.png", full_page=True)
            pg.locator(".ws-haupt").click(); pg.wait_for_timeout(700)
            pg.screenshot(path=f"{D}/fokus-2-laeuft-{tag}.png", full_page=True)
            # Runde fast vorbei: Ende in 1,5 s
            pg.evaluate("""() => { const k='uniwars-ws-timer-v1'; const z=JSON.parse(localStorage.getItem(k)); z.endetUm=Date.now()+1500; localStorage.setItem(k, JSON.stringify(z)); window.dispatchEvent(new StorageEvent('storage',{key:k})); }""")
            pg.wait_for_selector(".ws-zielfrage", timeout=8000); pg.wait_for_timeout(700)
            # Fragen der Aufgaben (global) stören hier nicht, gibt es ohne Aufgabe nicht
            pruefen(pg, f"fokus frage {tag}")
            pg.locator(".ws-zielfrage").scroll_into_view_if_needed()
            pg.screenshot(path=f"{D}/fokus-3-frage-{tag}.png", full_page=True)
            pg.locator(".ws-zielfrage button", has_text="Teilweise").click()
            if breite == 1440:
                for i in range(7):
                    pg.wait_for_timeout(70); pg.screenshot(path=f"{D}/fokus-4-flug-{tag}-{i}.png")
            pg.wait_for_timeout(900)
            if not pg.locator(".ws-runden li").count(): B.append(f"FOKUS {tag}: Runde fehlt in Heute")
            pruefen(pg, f"fokus danach {tag}")
            pg.screenshot(path=f"{D}/fokus-5-heute-{tag}.png", full_page=True)
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
