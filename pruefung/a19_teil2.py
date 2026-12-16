"""FEA-185 Teil 2 (Aufgaben-Dialog, Literatur) und Mindmap am Handy. PREFIX=..."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
P = os.environ.get("PREFIX", "nachher"); NUR = os.environ.get("NUR", "")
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
            if NUR != "mindmap":
                ctx = kontext(b, breite); pg = ctx.new_page()
                pg.goto(BASIS + "/literaturverwaltung", wait_until="load"); pg.wait_for_timeout(1500); ablehnen(pg)
                n = pg.locator("button", has_text="Quelle").first
                if n.count(): n.click(); pg.wait_for_timeout(600)
                w = pg.locator("button, label", has_text="Webseite")
                if w.count(): w.first.click(); pg.wait_for_timeout(300)
                f = pg.locator(".datumsfeld").first
                if f.count(): f.scroll_into_view_if_needed(); pg.wait_for_timeout(200)
                pg.screenshot(path=f"{D}/{P}-literatur-{tag}.png")
                pruefen(pg, f"literatur {tag}")
                ctx.close()
                ctx = kontext(b, breite); pg = ctx.new_page()
                pg.goto(BASIS + "/aufgaben", wait_until="load"); pg.wait_for_timeout(1500); ablehnen(pg)
                z = pg.locator(".aufgabe-zeile").first
                if z.count():
                    z.hover(); t = z.locator("button[aria-haspopup], .drei-punkte-menue button, button[aria-label*='Mehr']").first
                    if t.count(): t.click(); pg.wait_for_timeout(300)
                    m = pg.locator("[role=menuitem], button", has_text="Bearbeiten")
                    if m.count(): m.first.click(); pg.wait_for_timeout(600)
                print(tag, "Aufgaben-Dialog Datumsfelder:", pg.locator(".datumsfeld").count())
                pg.screenshot(path=f"{D}/{P}-aufgabe-{tag}.png")
                ctx.close()
            ctx = kontext(b, breite); pg = ctx.new_page()
            pg.goto(BASIS + "/mindmap/mm1", wait_until="load"); pg.wait_for_timeout(1800); ablehnen(pg)
            r = pg.evaluate("""() => { const s = document.querySelector('.mm-flaeche, svg.mm, .zf-flaeche svg, svg'); const g = document.querySelector('g[transform] '); 
              const f = g && g.closest('svg'); if (!f || !g) return null; const a = f.getBoundingClientRect(), i = g.getBoundingClientRect();
              return {links: Math.round(i.left - a.left), rechts: Math.round(a.right - i.right), oben: Math.round(i.top - a.top), unten: Math.round(a.bottom - i.bottom)}; }""")
            print(tag, "Mindmap Ränder:", r)
            pg.screenshot(path=f"{D}/{P}-mindmap-{tag}.png")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
