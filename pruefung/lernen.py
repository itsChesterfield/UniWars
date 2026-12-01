from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("HELL", "hochschule"), ("DUNKEL", "nacht")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite, h in ((390, 844), (1440, 900)):
            ctx = kontext(b, breite); pg = ctx.new_page(); pg.set_viewport_size({"width": breite, "height": h})
            pg.goto(BASIS + "/karteikarten/k1/lernen", wait_until="load"); pg.wait_for_timeout(2000)
            pg.keyboard.press("Space"); pg.wait_for_timeout(900)
            pg.screenshot(path=f"bilder/tester/lernen-{dt}-{breite}.png"); ctx.close()
