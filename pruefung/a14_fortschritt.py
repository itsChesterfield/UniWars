"""Aufgabe 14 Fortschritt: Wochenblatt, Wochenwechsel, Als Bild teilen (Download)."""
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
            pg.goto(BASIS + "/fortschritt", wait_until="load"); pg.wait_for_timeout(1600)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            if not pg.locator(".wb-blatt").count(): B.append(f"FORTSCHRITT {tag}: Blatt fehlt"); continue
            pruefen(pg, f"fortschritt {tag}")
            pg.screenshot(path=f"{D}/nach-fortschritt-{tag}.png", full_page=True)
            pg.locator(".wb-leiste button", has_text="Letzte Woche").click()
            if breite == 1440:
                for i in range(5): pg.wait_for_timeout(110); pg.locator(".wb").screenshot(path=f"{D}/fortschritt-wechsel-{tag}-{i}.png")
            pg.wait_for_timeout(700)
            pg.locator(".wb-leiste button", has_text="Diese Woche").click(); pg.wait_for_timeout(800)
            with pg.expect_download() as dl:
                pg.locator(".wb-leiste button", has_text="Als Bild teilen").click()
            dl.value.save_as(f"{D}/fortschritt-bild-{tag}.png")
            print(tag, pg.locator(".wb-stunden").inner_text(), "|", pg.locator(".wb-satz").inner_text())
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
