"""Aufgabe 14 Noten: Regler an offener Note, Skala wandert, Ziel wählen. Bilder bilder/a14/noten-*.png"""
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
            pg.goto(BASIS + "/noten", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            if not pg.locator(".na").count(): B.append(f"NOTEN {tag}: Rechner fehlt"); continue
            pruefen(pg, f"noten {tag}")
            pg.screenshot(path=f"{D}/nach-noten-{tag}.png", full_page=True)
            vorher = pg.locator(".na-wert .zahl").inner_text()
            r = pg.locator(".na-liste input[type=range]").first
            r.focus()
            for i in range(12):
                pg.keyboard.press("ArrowRight")
                if breite == 1440 and i % 3 == 0: pg.wait_for_timeout(90); pg.locator(".na").screenshot(path=f"{D}/noten-regler-{tag}-{i//3}.png")
            pg.wait_for_timeout(800)
            nachher = pg.locator(".na-wert .zahl").inner_text()
            if vorher == nachher: B.append(f"NOTEN {tag}: Gesamtnote bleibt {vorher}")
            pg.locator(".na-ziel button", has_text="1,3").click(); pg.wait_for_timeout(700)
            pg.locator(".na").screenshot(path=f"{D}/noten-ziel-{tag}.png")
            print(tag, vorher, "->", nachher, "|", pg.locator(".na-satz").inner_text())
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
