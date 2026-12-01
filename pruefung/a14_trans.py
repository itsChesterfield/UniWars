"""Aufgabe 14 Transkription: Aufnahme mit Wellenform und Wichtig (Fake-Mikrofon), Marken im Transkript springen."""
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
D = "/home/claude/pruefung/bilder/a14"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{dt}-{breite}"; ctx = kontext(b, breite); ctx.grant_permissions(["microphone"]); pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/transkription", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            pg.locator(".tra-start").click(); pg.wait_for_timeout(2500)
            if not pg.locator(".tra-wichtig").count(): B.append(f"TRA {tag}: kein Wichtig"); pg.screenshot(path=f"{D}/tra-fehlt-{tag}.png")
            else:
                pg.locator(".tra-wichtig").click(); pg.wait_for_timeout(3200); pg.locator(".tra-wichtig").click(); pg.wait_for_timeout(500)
                n = pg.locator(".tra-marken-live li").count()
                if n != 2: B.append(f"TRA {tag}: {n} Marken statt 2")
                pruefen(pg, f"aufnahme {tag}")
                pg.locator(".tra-aufnahme").screenshot(path=f"{D}/tra-aufnahme-{tag}.png")
            ctx.close()
            ctx = kontext(b, breite); pg = ctx.new_page()
            pg.goto(BASIS + "/transkription/tr1", wait_until="load"); pg.evaluate("localStorage.setItem('universe-tra-marken-tr1', JSON.stringify([70, 5]))")
            pg.reload(wait_until="load"); pg.wait_for_timeout(1500)
            if pg.locator(".tra-marke").count() != 2: B.append(f"TRA {tag}: Marken im Transkript fehlen")
            else:
                pg.locator(".tra-marke").first.click(); pg.wait_for_timeout(600)
                pruefen(pg, f"transkript {tag}")
                pg.screenshot(path=f"{D}/tra-transkript-{tag}.png", full_page=True)
                print(tag, [x.inner_text() for x in pg.locator(".tra-marke").all()], pg.locator(".tra-absatz.wichtig").count())
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
