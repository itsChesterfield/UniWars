"""Aufgabe 14: Bereichsseiten fotografieren. PREFIX=vor|nach SEITEN=/work-station,/ python3 a14_seiten.py"""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, pruefen, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "nach"); SEITEN = os.environ.get("SEITEN", "/work-station").split(",")
NUR = os.environ.get("NUR", "")
with sync_playwright() as p:
    b = p.chromium.launch()
    for theme, dt in (("DUNKEL", "nacht"), ("HELL", "hochschule")):
        mock(f"/__theme?w={theme}"); mock("/__modus?w=voll")
        for breite in (1440, 390):
            tag = f"{dt}-{breite}"
            if NUR and NUR not in tag: continue
            ctx = kontext(b, breite); pg = ctx.new_page(); f = []
            pg.on("pageerror", lambda e: f.append(str(e)))
            for s in SEITEN:
                pg.goto(BASIS + s, wait_until="load"); pg.wait_for_timeout(1300)
                k = pg.locator("button", has_text="Ablehnen")
                if k.count(): k.first.click(); pg.wait_for_timeout(200)
                pruefen(pg, f"{s} {tag}")
                n = s.strip("/").replace("/", "-") or "hub"
                pg.screenshot(path=f"/home/claude/pruefung/bilder/a14/{PREFIX}-{n}-{tag}.png", full_page=True)
            if f: B.append(f"JS {tag}: {f[:2]}")
            ctx.close()
    b.close()
print("\n".join(B) or "keine Befunde")
