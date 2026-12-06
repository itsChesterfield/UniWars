"""Aufgabe 17, Schritt 7b: PDF am Tablet. Unterstrich in Fachfarbe, Werkzeugleiste unten (Touch), Karten aus Markierungen mit Rückgängig."""
import os
from playwright.sync_api import sync_playwright
from audit import pruefen, B, mock, BASIS, COOKIE
D = "/home/claude/pruefung/bilder/a17"; os.makedirs(D, exist_ok=True)
URL = BASIS + "/pdf-reader/00000000-0000-4000-8000-0000000000d5"
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for name, vp, touch in (("tablet", (1180, 820), True), ("desktop", (1440, 900), False), ("handy", (390, 844), True)):
            tag = f"{dt}-{name}"
            ctx = b.new_context(viewport={"width": vp[0], "height": vp[1]}, has_touch=touch, is_mobile=touch and name == "handy")
            ctx.add_cookies([{"name": "sb-127-auth-token", "value": COOKIE, "url": BASIS}])
            pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(URL, wait_until="load"); pg.wait_for_timeout(3000)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            grob = pg.evaluate("matchMedia('(pointer: coarse)').matches")
            leiste = pg.locator(".pdf-werkzeuge")
            sichtbar = leiste.count() and leiste.is_visible()
            if grob != bool(sichtbar): B.append(f"{tag}: Leiste sichtbar={sichtbar}, coarse={grob}")
            if sichtbar:
                for h in pg.evaluate("[...document.querySelectorAll('.pdf-wz')].map(e => [e.textContent.trim() || e.ariaLabel, e.getBoundingClientRect().height, e.getBoundingClientRect().width])"):
                    if h[1] < 48 or h[2] < 48: B.append(f"{tag}: Ziel {h[0]} {h[1]}x{h[2]}")
            spans = pg.locator(".textLayer span")
            if not spans.count(): B.append(f"{tag}: keine Textebene"); ctx.close(); continue
            spans.filter(has_text="Reliabilit").first.click(click_count=3); pg.wait_for_timeout(600)
            knopf = pg.locator(".pdf-markier-menue button", has_text="Markieren")
            if not knopf.count(): B.append(f"{tag}: kein Markieren im Auswahlmenü"); pg.screenshot(path=f"{D}/pdf-fehlt-{tag}.png"); ctx.close(); continue
            knopf.click(); pg.wait_for_timeout(800)
            st = pg.evaluate("(() => { const m = document.querySelector('.pdf-marker'); if (!m) return null; const c = getComputedStyle(m); return [c.boxShadow, c.backgroundColor]; })()")
            print(tag, "Marker", st)
            if not st or "inset" not in st[0]: B.append(f"{tag}: Marker ohne Unterstrich {st}")
            pg.mouse.click(5, 5); pg.wait_for_timeout(200)
            pruefen(pg, f"pdf {tag}")
            pg.screenshot(path=f"{D}/pdf-{tag}.png")
            if sichtbar:
                pg.locator(".pdf-wz", has_text="Karten aus Markierungen").click(); pg.wait_for_timeout(250)
                pg.screenshot(path=f"{D}/pdf-satz-{tag}.png"); pg.wait_for_timeout(500)
                satz = pg.locator(".pdf-satz").inner_text() if pg.locator(".pdf-satz").count() else ""
                fokus = pg.evaluate("document.activeElement?.textContent")
                print(tag, "Satz:", satz.replace("\n", " | "), "Fokus:", fokus)
                if "angelegt" not in satz: B.append(f"{tag}: kein Satz ({satz})")
                if fokus != "Rückgängig": B.append(f"{tag}: Fokus {fokus}")
                pruefen(pg, f"pdf satz {tag}")
                pg.locator(".pdf-satz button").click(); pg.wait_for_timeout(300)
                if pg.locator(".pdf-satz").count(): B.append(f"{tag}: Satz bleibt nach Rückgängig")
                anim = pg.evaluate("(() => { const a = document.querySelector('.pdf-werkzeuge'); return a ? getComputedStyle(a).transform : ''; })()")
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
