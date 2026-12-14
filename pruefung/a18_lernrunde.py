"""FEA-174: Karte sitzt (24 px, 160 ms, transform und opacity), Strg Z nimmt die letzte Bewertung zurück."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
D = "/home/claude/pruefung/bilder/a18"; os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for thema in ("DUNKEL", "HELL"):
        for red in (False, True):
            mock(f"/__theme?w={thema}"); mock("/__modus?w=voll")
            ctx = kontext(b, 1440)
            if red:
                c2 = b.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce"); c2.add_cookies(ctx.cookies()); ctx = c2
            pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
            pg.goto(BASIS + "/karteikarten/k1/lernen", wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(200)
            tag = f"{thema.lower()}{'-red' if red else ''}"
            vorne1 = pg.locator(".kk-lernkarte").inner_text()[:40]
            pg.keyboard.press("Space"); pg.wait_for_timeout(400)
            pg.keyboard.press("3"); pg.wait_for_timeout(30)
            anim = pg.evaluate("(() => { const k = document.querySelector('.kk-lernkarte'); if (!k) return null; return k.getAnimations().map(a => [a.effect.getTiming().duration, JSON.stringify(a.effect.getKeyframes().map(x => [x.transform, x.opacity]))]); })()")
            pg.screenshot(path=f"{D}/lr-sitzt-{tag}.png")
            pg.wait_for_timeout(500)
            vorne2 = pg.locator(".kk-lernkarte").inner_text()[:40]
            pg.keyboard.press("Control+z"); pg.wait_for_timeout(400)
            vorne3 = pg.locator(".kk-lernkarte").inner_text()[:40]
            bewert = pg.locator(".kk-bewert").count()
            pg.screenshot(path=f"{D}/lr-zurueck-{tag}.png")
            print(tag, "Animation", anim, "| Karte 1:", vorne1[:25], "| danach:", vorne2[:25], "| nach Strg Z:", vorne3[:25], "| Bewertung sichtbar:", bewert)
            if vorne3 != vorne1: B.append(f"{tag}: Strg Z bringt nicht dieselbe Karte zurück")
            if not bewert: B.append(f"{tag}: nach Strg Z keine Bewertung sichtbar")
            if not anim or anim[0][0] != 160: B.append(f"{tag}: Animation {anim}")
            if red and anim and "translateX" in anim[0][1]: B.append(f"{tag}: reduziert mit Bewegung")
            if f: B.append(f"{tag} JS: {f[:2]}")
            ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
