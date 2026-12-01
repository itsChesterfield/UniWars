"""Aufgabe 14 PDF-Reader: Goldlinie Lesefortschritt, Markierung wird Karteikarte (fliegt zur Symbolleiste)."""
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
            pg.goto(BASIS + "/pdf-reader/00000000-0000-4000-8000-0000000000d5", wait_until="load"); pg.wait_for_timeout(3000)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            if not pg.locator(".pdf-fortschritt").count(): B.append(f"PDF {tag}: keine Goldlinie")
            spans = pg.locator(".textLayer span")
            if not spans.count(): B.append(f"PDF {tag}: keine Textebene"); pg.screenshot(path=f"{D}/pdf-fehlt-{tag}.png"); ctx.close(); continue
            ziel = spans.filter(has_text="Reliabilit").first
            ziel.click(click_count=3); pg.wait_for_timeout(500)
            if not pg.locator(".pdf-markier-menue .pdf-farbpunkt").count(): B.append(f"PDF {tag}: kein Auswahlmenü"); ctx.close(); continue
            pg.locator(".pdf-markier-menue .pdf-farbpunkt").first.click(); pg.wait_for_timeout(800)
            pg.locator(".pdf-marker").first.click(force=True); pg.wait_for_timeout(500)
            if not pg.locator(".pdf-als-karte").count(): B.append(f"PDF {tag}: kein Knopf Als Karteikarte"); pg.screenshot(path=f"{D}/pdf-fehlt-{tag}.png"); ctx.close(); continue
            pruefen(pg, f"pdf menue {tag}")
            pg.screenshot(path=f"{D}/pdf-menue-{tag}.png")
            pg.locator(".pdf-als-karte").click()
            if breite == 1440:
                for i in range(6): pg.wait_for_timeout(90); pg.screenshot(path=f"{D}/pdf-flug-{tag}-{i}.png")
            pg.wait_for_timeout(800)
            m = pg.locator(".meldung").all_inner_texts()
            print(tag, m)
            pg.screenshot(path=f"{D}/pdf-karte-{tag}.png")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
