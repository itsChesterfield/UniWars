"""FEA-188/189: Notiz-Tabs räumen sich auf; Sammelaktion erst ab zwei Markierungen. PREFIX=vorher|nachher"""
import os, json, time
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
P = os.environ.get("PREFIX", "nachher")
D = "/home/claude/pruefung/bilder/a19"; os.makedirs(D, exist_ok=True)
def ablehnen(pg):
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b = p.chromium.launch()
    for thema in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={thema}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{thema.lower()}-{breite}"
            ctx = kontext(b, breite); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/notizen?id=no1", wait_until="load"); pg.wait_for_timeout(1500); ablehnen(pg)
            alt = int(time.time()*1000) - 9*86400000
            pg.evaluate(f"localStorage.setItem('uniwars-notiz-tabs', JSON.stringify([{{id:'no2',t:{alt}}},{{id:'no1',t:{alt}}}]))")
            pg.goto(BASIS + "/notizen?id=no1", wait_until="load"); pg.wait_for_timeout(1500)
            print(tag, "Tabs nach 9 Tagen:", pg.evaluate("localStorage.getItem('uniwars-notiz-tabs')"))
            n = []
            absatz = pg.locator(".md-flaeche p").first
            box = absatz.bounding_box()
            for i in range(2):
                pg.mouse.dblclick(box["x"] + 12 + i * 120, box["y"] + box["height"] / 2); pg.wait_for_timeout(200)
                m = pg.locator(".al-leiste .al-knopf", has_text="Markieren")
                if m.count(): m.click(); pg.wait_for_timeout(250)
                pg.keyboard.press("End"); pg.wait_for_timeout(150)
                k = pg.locator(".nk-karten")
                n.append(f"{i+1}: {'sichtbar ' + k.inner_text() if k.count() and k.is_visible() else 'weg'}")
            print(tag, "Sammelknopf", n)
            pg.screenshot(path=f"{D}/{P}-notiz-{tag}.png")
            pruefen(pg, f"notiz {tag}")
            if f: B.append(f"{tag} JS: {f[:2]}")
            ctx.close()
    # PDF Reader am Desktop, beide Designs
    for thema in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={thema}")
        ctx = kontext(b, 1440); pg = ctx.new_page()
        pg.goto(BASIS + "/pdf-reader/00000000-0000-4000-8000-0000000000d5", wait_until="load"); pg.wait_for_timeout(2500); ablehnen(pg)
        k = pg.locator(".pdf-karten-gruppe")
        print(thema, "PDF Sammelknopf:", k.inner_text() if k.count() else "weg")
        pg.screenshot(path=f"{D}/{P}-pdf-{thema.lower()}.png", clip={"x": 0, "y": 0, "width": 1440, "height": 220})
        ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
