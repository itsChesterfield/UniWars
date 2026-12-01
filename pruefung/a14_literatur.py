"""Aufgabe 14 Literatur: DOI einwerfen, Felder füllen sich, Zitat, in meine Quellen."""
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
            pg.goto(BASIS + "/literaturverwaltung", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.locator("#lit-einwerfen-feld").fill("blabla")
            pg.locator("button", has_text="Quelle erkennen").click(); pg.wait_for_timeout(800)
            if not pg.locator("#lit-einwerfen-fehler").count(): B.append(f"LIT {tag}: kein Fehlertext bei Unsinn")
            pg.locator("#lit-einwerfen-feld").fill("https://doi.org/10.1007/978-3-662-61532-4")
            pg.locator("button", has_text="Quelle erkennen").click()
            if breite == 1440:
                for i in range(6): pg.wait_for_timeout(130); pg.locator(".lit-einwerfen").screenshot(path=f"{D}/lit-fuellen-{tag}-{i}.png")
            pg.wait_for_timeout(1200)
            if not pg.locator(".lit-einwerfen-zitat").count(): B.append(f"LIT {tag}: kein Zitat"); pg.screenshot(path=f"{D}/lit-fehlt-{tag}.png")
            pruefen(pg, f"literatur {tag}")
            pg.screenshot(path=f"{D}/nach-literatur-{tag}.png", full_page=True)
            print(tag, pg.locator(".lit-einwerfen-zitat p").inner_text() if pg.locator(".lit-einwerfen-zitat p").count() else "-")
            pg.locator("button", has_text="In meine Quellen").click(); pg.wait_for_timeout(1200)
            if pg.locator(".lit-einwerfen-karte").count(): B.append(f"LIT {tag}: Karte bleibt nach Speichern")
            if not pg.locator(".lit-tabelle td", has_text="Psychologische Diagnostik").count(): B.append(f"LIT {tag}: Quelle nicht in der Liste")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
