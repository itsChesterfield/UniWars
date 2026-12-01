"""Aufgabe 14 Hub Tagesbogen: abhaken füllt die Goldlinie, dann Abendansicht. Bilder in bilder/a14/hub-*.png"""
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
            pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(2600)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            haken = pg.locator("section[aria-label=Heute] .bue-haken")
            n = haken.count()
            if not n: B.append(f"HUB {tag}: keine Haken"); continue
            for i in range(n):
                if i == n - 1: pg.screenshot(path=f"{D}/hub-1-fast-{tag}.png")
                haken.nth(i).click()
                if breite == 1440 and i == 0:
                    for j in range(5): pg.wait_for_timeout(110); pg.screenshot(path=f"{D}/hub-2-fuellen-{tag}-{j}.png", clip={"x": 0, "y": 0, "width": 1440, "height": 900})
                pg.wait_for_timeout(250)
            pg.wait_for_timeout(900)
            if not pg.locator(".bue-abend").count(): B.append(f"HUB {tag}: keine Abendansicht nach {n} Haken")
            pruefen(pg, f"hub abend {tag}")
            pg.screenshot(path=f"{D}/hub-3-abend-{tag}.png")
            pg.locator(".bue-abend button", has_text="Zurück zum Tag").click(); pg.wait_for_timeout(500)
            pg.screenshot(path=f"{D}/hub-4-zurueck-{tag}.png")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
