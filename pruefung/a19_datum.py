"""FEA-185: eigenes Datumsfeld in Schnell erfassen und Einstellungen. PREFIX=vorher|nachher"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
P = os.environ.get("PREFIX", "nachher")
D = "/home/claude/pruefung/bilder/a19"; os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for thema in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={thema}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{thema.lower()}-{breite}"
            ctx = kontext(b, breite); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.evaluate("window.dispatchEvent(new CustomEvent('uniwars-schnell-erfassen',{detail:{modus:'PRUEFUNG',titel:'Klausur Statistik'}}))")
            pg.wait_for_timeout(800)
            u = pg.locator("button.erfassen-unter-knopf", has_text="Unteraufgabe")
            if u.count(): u.last.click(); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{D}/{P}-erfassen-{tag}.png")
            feld = pg.locator(".datumsfeld input").first
            if P == "nachher" and feld.count():
                feld.fill("3.2."); feld.press("Tab"); pg.wait_for_timeout(200)
                werte = pg.locator(".datumsfeld input").evaluate_all("els => els.map(e => e.value)")
                print(tag, "nach 3.2. + Tab:", werte[:2])
                feld.press("ArrowUp"); pg.wait_for_timeout(100)
                print(tag, "Pfeil hoch:", feld.input_value())
                pg.locator(".df-kalender").first.click(); pg.wait_for_timeout(300)
                pg.screenshot(path=f"{D}/{P}-kalender-{tag}.png")
                pg.locator(".df-tag", has_text="14").first.click(); pg.wait_for_timeout(200)
                print(tag, "Klick 14:", feld.input_value(), "Ebene zu:", pg.locator(".df-ebene").count() == 0)
                pruefen(pg, f"erfassen {tag}")
            if f: B.append(f"{tag} JS: {f[:2]}")
            ctx.close()
            ctx = kontext(b, breite); pg = ctx.new_page()
            pg.goto(BASIS + "/einstellungen", wait_until="load"); pg.wait_for_timeout(1500)
            el = pg.locator(".datumsfeld, input[type=date]").first
            if el.count():
                el.scroll_into_view_if_needed(); pg.wait_for_timeout(200)
                pg.screenshot(path=f"{D}/{P}-einstellungen-{tag}.png")
            else: print(tag, "Einstellungen: kein Datumsfeld sichtbar")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
