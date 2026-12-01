"""Aufgabe 14 Mindmap: Äste anlegen (Tab, Text, Enter), Wachsen als Bilderfolge, dann neu laden (Aufbau nach Tiefe)."""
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
            pg.goto(BASIS + "/mindmap/mm1", wait_until="load"); pg.wait_for_timeout(1800)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            wurzel = pg.locator(".zf-knoten").first
            wurzel.click(); pg.wait_for_timeout(200)
            for i, name in enumerate(["Panikstörung", "Soziale Phobie", "Behandlung"]):
                wurzel.click(); pg.wait_for_timeout(150)
                pg.keyboard.press("Tab"); pg.wait_for_timeout(120)
                pg.keyboard.type(name); pg.keyboard.press("Enter")
                if breite == 1440 and i == 2:
                    for j in range(6): pg.wait_for_timeout(110); pg.screenshot(path=f"{D}/mindmap-waechst-{tag}-{j}.png")
                pg.wait_for_timeout(900)
            pruefen(pg, f"mindmap {tag}")
            n = pg.locator(".mm-ast").count()
            if n < 3: B.append(f"MINDMAP {tag}: nur {n} Äste")
            pg.screenshot(path=f"{D}/nach-mindmap-{tag}.png")
            print(tag, n, "Äste")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
