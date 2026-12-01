"""Aufgabe 14 Lernraum: Räume mit Ring und nächstem Schritt, Raum öffnen."""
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
            pg.goto(BASIS + "/lernraum", wait_until="load")
            if breite == 1440:
                for i in range(4): pg.wait_for_timeout(150); pg.screenshot(path=f"{D}/lernraum-ein-{tag}-{i}.png")
            pg.wait_for_timeout(1200)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            n = pg.locator(".lr-raum").count()
            if not n: B.append(f"LERNRAUM {tag}: keine Räume"); continue
            pruefen(pg, f"lernraum {tag}")
            pg.screenshot(path=f"{D}/nach-lernraum-{tag}.png", full_page=True)
            pg.locator(".lr-raum-kopf").first.click(); pg.wait_for_timeout(600)
            pruefen(pg, f"lernraum offen {tag}")
            pg.screenshot(path=f"{D}/lernraum-offen-{tag}.png", full_page=True)
            print(tag, n, [x.inner_text() for x in pg.locator(".lr-raum-schritt p").all()])
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
