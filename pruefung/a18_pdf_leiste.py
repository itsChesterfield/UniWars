"""FEA-180/154/128/179: flache PDF-Leiste, offene PDFs als Reiter, eigener Zoom, keine Seiten-Scrollbar."""
import json, os
from playwright.sync_api import sync_playwright
from audit import BASIS, COOKIE, mock, pruefen, B
D = "/home/claude/pruefung/bilder/a18"; os.makedirs(D, exist_ok=True)
URL = BASIS + "/pdf-reader/00000000-0000-4000-8000-0000000000d5"
MESS = """(() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height), Math.round(b.bottom)]; };
  const h = document.documentElement; return {seiteScrollt: h.scrollHeight - h.clientHeight, leiste: r('.pdf-leiste'), flaeche: r('.pdf-flaeche'), reiter: document.querySelectorAll('.pdf-offen').length, select: document.querySelectorAll('.pdf-leiste select').length, karten: (() => { const k = document.querySelector('.pdf-karten-gruppe'); return k ? getComputedStyle(k).display : null; })()}; })()"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for th in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={th}"); mock("/__modus?w=voll")
        for name, vp, touch in (("desktop", (1440, 900), False), ("tablet", (1180, 820), True)):
            ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, has_touch=touch)
            ctx.add_cookies([{"name": "sb-127-auth-token", "value": COOKIE, "url": BASIS}])
            pg = ctx.new_page(); fehler = []; pg.on("pageerror", lambda e: fehler.append(str(e)))
            pg.goto(URL, wait_until="load"); pg.wait_for_timeout(2500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            tag = f"{th.lower()}-{name}"
            m = pg.evaluate(MESS); print(tag, "eine", m)
            if m["seiteScrollt"] > 0: B.append(f"{tag}: Seite scrollt {m['seiteScrollt']} px")
            if m["select"]: B.append(f"{tag}: natives select")
            if (m["karten"] == "none") != touch: B.append(f"{tag}: Karten oben {m['karten']}")
            # zwei offene PDFs
            schl = pg.evaluate("Object.keys(localStorage).find(k => k.startsWith('uniwars-offene-pdfs-v1:'))")
            pg.evaluate(f"localStorage.setItem({json.dumps(schl)}, JSON.stringify(['da1', 'da5', '00000000-0000-4000-8000-0000000000d5']))")
            pg.reload(wait_until="load"); pg.wait_for_timeout(2500)
            m = pg.evaluate(MESS); print(tag, "drei", m)
            if m["reiter"] < 2: B.append(f"{tag}: keine Reiter")
            pg.mouse.move(700, 600)
            pg.screenshot(path=f"{D}/pdf-leiste-{tag}.png", clip={"x": 0, "y": 0, "width": vp[0], "height": 220})
            pruefen(pg, f"pdf {tag}")
            if not touch:
                pg.locator(".pdf-zoom").click(); pg.wait_for_timeout(300)
                pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(100)
                print(tag, "Fokus", pg.evaluate("document.activeElement.textContent"))
                pg.screenshot(path=f"{D}/pdf-zoom-{tag}.png", clip={"x": 300, "y": 0, "width": 900, "height": 420})
                pg.keyboard.press("Enter"); pg.wait_for_timeout(500)
                print(tag, "Zoom jetzt", pg.locator(".pdf-zoom").text_content(), "offen", pg.locator(".pdf-zoom-liste").count())
                # Scrollen bis ans Ende: Leiste bleibt sichtbar
                pg.mouse.move(700, 500)
                for _ in range(30): pg.mouse.wheel(0, 800)
                pg.wait_for_timeout(500)
                print(tag, "nach Scrollen", pg.evaluate(MESS)["leiste"], pg.evaluate("window.scrollY"))
            if fehler: B.append(f"{tag}: {fehler[:2]}")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
