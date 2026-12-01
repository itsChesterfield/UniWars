"""Aufgabe 14 Aufgaben: Wochenlinie, abhaken, Flug nach Heute geschafft, Wieder öffnen. Bilder bilder/a14/aufgaben-*.png"""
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
            pg.goto(BASIS + "/aufgaben", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pruefen(pg, f"aufgaben {tag}")
            pg.screenshot(path=f"{D}/nach-aufgaben-{tag}.png", full_page=True)
            punkte = pg.locator(".ag-woche-lauf.punkt").count()
            if not punkte: B.append(f"AUFGABEN {tag}: keine Punkte auf der Wochenlinie")
            boxen = pg.locator("section[aria-labelledby=abschnitt-todos] .entry-row:not(.entry-erledigt) input[type=checkbox]")
            vorher = boxen.count()
            titel = pg.locator("section[aria-labelledby=abschnitt-todos] .entry-row:not(.entry-erledigt) .entry-title").first.inner_text()
            boxen.first.click()
            if breite == 1440:
                for i in range(10): pg.wait_for_timeout(110); pg.screenshot(path=f"{D}/aufgaben-flug-{tag}-{i}.png")
            pg.wait_for_timeout(1400)
            if not pg.locator(".ag-liste li", has_text=titel).count(): B.append(f"AUFGABEN {tag}: {titel} nicht in Heute geschafft")
            pg.locator(".ag-geschafft").scroll_into_view_if_needed(); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{D}/aufgaben-geschafft-{tag}.png")
            pg.locator(".ag-liste button", has_text="Wieder öffnen").first.click(); pg.wait_for_timeout(700)
            if pg.locator("section[aria-labelledby=abschnitt-todos] .entry-row:not(.entry-erledigt) input[type=checkbox]").count() != vorher: B.append(f"AUFGABEN {tag}: Wieder öffnen bringt die Zeile nicht zurück")
            print(tag, punkte, "Punkte", titel)
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
