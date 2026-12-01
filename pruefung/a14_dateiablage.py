"""Aufgabe 14 Dateiablage: Datei ohne Fach hochladen, Fachvorschlag mit Begründung, ein Klick legt ab."""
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
            pg.goto(BASIS + "/dateiablage", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.locator("input[type=file]").first.set_input_files(files=[{"name": f"Methodenlehre_Uebung3_{tag}.pdf", "mimeType": "application/pdf", "buffer": open("/tmp/x.pdf", "rb").read()}])
            pg.wait_for_timeout(2500)
            if not pg.locator(".dat-upload-vorschlag").count():
                B.append(f"DATEI {tag}: kein Vorschlag {pg.locator('.dat-uploads').all_inner_texts()}"); pg.screenshot(path=f"{D}/dat-fehlt-{tag}.png"); ctx.close(); continue
            pruefen(pg, f"dateiablage vorschlag {tag}")
            pg.screenshot(path=f"{D}/nach-dateiablage-{tag}.png")
            print(tag, pg.locator(".dat-upload-vorschlag").inner_text())
            pg.locator(".dat-uploads button", has_text="ablegen").click()
            if breite == 1440:
                for i in range(5): pg.wait_for_timeout(90); pg.screenshot(path=f"{D}/dat-flug-{tag}-{i}.png")
            pg.wait_for_timeout(800)
            if pg.locator(".dat-upload-vorschlag").count(): B.append(f"DATEI {tag}: Vorschlag bleibt")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
