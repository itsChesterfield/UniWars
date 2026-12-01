"""Aufgabe 14 Präsentationen: Zeitplan, Ziel eintragen, Probelauf, zu lange Folie markiert, Reihenfolge per Pfeil."""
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
            pg.goto(BASIS + "/praesentationen/pr2", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.screenshot(path=f"{D}/vor-praes-{tag}.png")
            pg.locator("button", has_text="Zeitplan").click(); pg.wait_for_timeout(500)
            felder = pg.locator(".prae-ziel-feld")
            felder.nth(0).fill("0:02"); felder.nth(0).press("Enter")
            felder.nth(1).fill("0:05"); felder.nth(1).press("Enter"); pg.wait_for_timeout(300)
            pg.locator(".prae-zeitplan button", has_text="Probelauf").click(); pg.wait_for_timeout(3500)
            if breite == 1440: pg.screenshot(path=f"{D}/praes-probelauf-{tag}.png")
            pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(1200)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(800)
            if not pg.locator(".prae-zeitplan tr.zu-lang").count(): B.append(f"PRAES {tag}: keine zu lange Folie markiert")
            pg.locator(".prae-zeitplan").scroll_into_view_if_needed()
            pruefen(pg, f"praes zeitplan {tag}")
            pg.screenshot(path=f"{D}/nach-praes-{tag}.png", full_page=True)
            erste = pg.locator(".prae-zeitplan-tabelle tbody th").first.inner_text()
            pg.locator(".prae-zeitplan-pfeile button[aria-label$='nach unten']").first.click(); pg.wait_for_timeout(400)
            if pg.locator(".prae-zeitplan-tabelle tbody th").nth(1).inner_text().split(" ", 1)[1] != erste.split(" ", 1)[1]: B.append(f"PRAES {tag}: Pfeil verschiebt nicht")
            print(tag, pg.locator(".prae-zeitplan-summe").inner_text())
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
