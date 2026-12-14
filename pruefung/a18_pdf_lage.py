"""FEA-184: Lesestelle im PDF bleibt beim Ändern der Fenstergröße und beim Zoom."""
from playwright.sync_api import sync_playwright
from audit import BASIS, COOKIE, mock
URL = BASIS + "/pdf-reader/00000000-0000-4000-8000-0000000000d5"
JS_LAGE = """(() => { const c = document.querySelector('.pdf-flaeche') || document.querySelector('[class*=pdf-scroll]');
 const seiten = [...document.querySelectorAll('[data-seite], .pdf-seite')];
 const st = c.scrollTop; let s = 0, a = 0;
 seiten.forEach((el, i) => { if (el.offsetTop <= st + 1) { s = i + 1; a = (st - el.offsetTop) / el.offsetHeight; } });
 return [s, Math.round(a * 100) / 100, seiten.length, Math.round(st)]; })()"""
with sync_playwright() as p:
    b = p.chromium.launch()
    mock("/__theme?w=DUNKEL"); mock("/__modus?w=voll")
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    ctx.add_cookies([{"name": "sb-127-auth-token", "value": COOKIE, "url": BASIS}])
    pg = ctx.new_page(); pg.goto(URL, wait_until="load"); pg.wait_for_timeout(3000)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    print("Klassen", pg.evaluate("(() => { const s = document.querySelector('canvas[aria-label^=Seite]'); let e = s; const r = []; for (let i=0;i<4&&e;i++){ r.push(e.className); e = e.parentElement; } return r; })()"))
    seiten = pg.evaluate("document.querySelectorAll('canvas[aria-label^=Seite]').length")
    pg.evaluate("""(() => { const cv = document.querySelectorAll('canvas[aria-label^=Seite]'); const el = cv[Math.min(1, cv.length-1)].parentElement;
      let c = el.parentElement; while (c && c.scrollHeight <= c.clientHeight) c = c.parentElement;
      c.scrollTop = el.offsetTop + el.offsetHeight * 0.5; })()""")
    pg.wait_for_timeout(500)
    def lage():
        return pg.evaluate("""(() => { const cv = [...document.querySelectorAll('canvas[aria-label^=Seite]')].map(x => x.parentElement);
          let c = cv[0].parentElement; while (c && c.scrollHeight <= c.clientHeight) c = c.parentElement;
          const st = c.scrollTop; let s = 0, a = 0;
          cv.forEach((el, i) => { if (el.offsetTop <= st + 1) { s = i + 1; a = (st - el.offsetTop) / el.offsetHeight; } });
          return [s, Math.round(a * 100) / 100]; })()""")
    print("Seiten", seiten, "vorher", lage())
    for w, h in ((1100, 800), (1920, 1080), (1440, 900)):
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(700)
        print(w, lage())
    pg.locator("button[aria-label=Vergrößern]").click(); pg.wait_for_timeout(700); print("Zoom +", lage())
    pg.locator("button[aria-label=Verkleinern]").click(); pg.wait_for_timeout(700); print("Zoom -", lage())
    b.close()
