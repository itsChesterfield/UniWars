"""Aufgabe 14 Termine: Zeitband, Termin wählen, Seitenpanel. Bilder bilder/a14/termine-*.png"""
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
            pg.goto(BASIS + "/termine", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            n = pg.locator(".tz-termin").count()
            if not n: B.append(f"TERMINE {tag}: keine Termine im Band")
            pruefen(pg, f"termine {tag}")
            pg.screenshot(path=f"{D}/nach-termine-{tag}.png", full_page=True)
            if n > 1:
                pg.locator(".tz-termin").nth(n - 1).click()
                if breite == 1440:
                    for i in range(4): pg.wait_for_timeout(80); pg.screenshot(path=f"{D}/termine-panel-{tag}-{i}.png")
                pg.wait_for_timeout(500)
                pg.screenshot(path=f"{D}/termine-gewaehlt-{tag}.png", full_page=True)
            print(tag, n, "Termine", pg.locator(".tz-panel-titel").inner_text() if pg.locator(".tz-panel-titel").count() else "-")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
