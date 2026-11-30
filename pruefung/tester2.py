from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
def warte(pg, ms=1200): pg.wait_for_timeout(ms)
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite, h in ((1440, 900), (390, 844)):
            t = f"{dt}-{breite}"
            ctx = kontext(b, breite); pg = ctx.new_page(); pg.set_viewport_size({"width": breite, "height": h})
            pg.on("dialog", lambda d: d.dismiss())
            def bild(n): pg.screenshot(path=f"bilder/tester/x-{n}-{t}.png")
            pg.goto(BASIS + "/", wait_until="load"); warte(pg, 2200)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click()
            # Erfassen
            e = pg.get_by_role("button", name="Erfassen")
            if e.count(): e.first.click(); warte(pg, 800); bild("erfassen"); pg.keyboard.press("Escape"); warte(pg, 400)
            # Suche
            pg.keyboard.press("Control+k"); warte(pg, 800); pg.keyboard.type("angst"); warte(pg, 900); bild("suche"); pg.keyboard.press("Escape"); warte(pg, 400)
            # Benachrichtigungen
            g = pg.locator("button[aria-label*='Benachrichtigung'], button[aria-label*='Mitteilung']")
            if g.count(): g.first.click(); warte(pg, 800); bild("glocke"); pg.keyboard.press("Escape"); warte(pg, 400)
            # Notiz öffnen
            pg.goto(BASIS + "/notizen", wait_until="load"); warte(pg, 1800)
            n = pg.locator("text=Exposition").first
            if n.count(): n.click(); warte(pg, 1500); bild("notiz")
            # Karteikarten lernen
            pg.goto(BASIS + "/karteikarten/k1/lernen", wait_until="load"); warte(pg, 1800); bild("lernen")
            pg.keyboard.press("Space"); warte(pg, 800); bild("lernen-rueck")
            # Präsentation öffnen
            pg.goto(BASIS + "/praesentationen/pr2", wait_until="load"); warte(pg, 2000); bild("praesentation")
            # Stapel öffnen
            pg.goto(BASIS + "/karteikarten/k1", wait_until="load"); warte(pg, 1800); bild("stapel")
            ctx.close()
