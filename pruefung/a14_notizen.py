"""Aufgabe 14 Notizen: Schreibmodus an und aus (Escape)."""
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
            pg.goto(BASIS + "/notizen", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            if not pg.locator(".notiz-schreibmodus").count():
                pg.locator(".notiz-liste button, .notiz-liste a").first.click(); pg.wait_for_timeout(1000)
            pg.screenshot(path=f"{D}/vor-schreibmodus-{tag}.png")
            pg.locator(".notiz-schreibmodus").click()
            pg.mouse.move(breite // 2, 700)
            if breite == 1440:
                for i in range(4): pg.wait_for_timeout(90); pg.screenshot(path=f"{D}/notizen-schreib-{tag}-{i}.png")
            pg.wait_for_timeout(500)
            pg.locator(".ProseMirror").first.click()
            pruefen(pg, f"notizen schreibmodus {tag}")
            pg.screenshot(path=f"{D}/nach-schreibmodus-{tag}.png")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
            if pg.evaluate("document.documentElement.dataset.schreibmodus") == "an": B.append(f"NOTIZEN {tag}: Escape beendet nicht")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
