"""Hub-Kapitelleiste bei offenem Studio, Umbruch „Personalisierung“, Idee-Flagge. PREFIX=v python3 ende.py"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "e")
def bild(pg, n, ziel=None): (ziel or pg).screenshot(path=f"/home/claude/pruefung/bilder/{PREFIX}-{n}.png")
def banner(pg):
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)

UEBERLAPP = """() => {
  const nav = document.querySelector('.buehne-nav'); if (!nav) return 'keine Leiste';
  const n = nav.getBoundingClientRect();
  const szene = document.querySelector('.szene.ein'); if (!szene) return 'keine Szene';
  const treffer = [];
  for (const e of szene.querySelectorAll('a, button, b, h2, h3, p, span')) {
    if (e.closest('.buehne-nav')) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.right > n.left + 2 && r.left < n.right && r.bottom > n.top && r.top < n.bottom) treffer.push((e.innerText || '').trim().slice(0, 30));
  }
  return treffer.filter(Boolean).slice(0, 4).join(' | ');
}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll"); mock("/__leiste?w=auto")
        for breite in [int(x) for x in os.environ.get("BREITEN", "1440,1280,390").split(",")]:
            tag = f"{dt}-{breite}"
            ctx = kontext(b, breite); pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/", wait_until="networkidle"); pg.wait_for_timeout(2500); banner(pg)
            bild(pg, f"hub-{tag}")
            if breite != 390:
                pg.keyboard.press("Control+j")
                try: pg.wait_for_selector(".studio-panel", timeout=30000); pg.wait_for_timeout(1200)
                except Exception: B.append(f"STUDIO {tag}: öffnet nicht")
                for i in range(3):
                    knoepfe = pg.locator(".buehne-nav button")
                    if knoepfe.count() > i: knoepfe.nth(i).click(); pg.wait_for_timeout(1300)
                    u = pg.evaluate(UEBERLAPP)
                    if u and u not in ("keine Leiste",): B.append(f"UEBERLAPP {tag} Kapitel {i + 1}: {u}")
                    bild(pg, f"hub-studio-{i + 1}-{tag}")
                pruefen(pg, f"hub studio {tag}")
            pg.goto(BASIS + "/einstellungen/personalisierung", wait_until="load"); pg.wait_for_timeout(1500)
            h = pg.locator(".bk-titel, .bk h1").first
            if h.count():
                zeilen = h.evaluate("e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))")
                woerter = h.evaluate("""e => [...e.querySelectorAll('.steig-wort')].filter(w => {
                    const t = [...w.querySelectorAll('.steig-z')].map(z => z.getBoundingClientRect().top);
                    return t.length && Math.max(...t) - Math.min(...t) > 2; }).map(w => w.innerText).join(',')""")
                if woerter: B.append(f"UMBRUCH {tag}: Wort getrennt: {woerter}")
                bild(pg, f"pers-{tag}", pg.locator(".bk").first)
            fl = pg.locator(".idee-flagge").first
            if fl.count():
                bild(pg, f"flagge-{tag}")
            for x in f: B.append(f"KONSOLE {tag}: {x[:200]}")
            ctx.close()
    mock("/__theme?w=DUNKEL"); b.close()
print("\n".join(B) or "keine Befunde")
