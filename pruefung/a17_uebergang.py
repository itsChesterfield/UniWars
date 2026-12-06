"""Aufgabe 17, Schritt 4d: Reiterwechsel (1440) und Wischen am Handy (390, Touch über CDP)."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS
PREFIX = os.environ.get("PREFIX", "4d"); D = "/home/claude/pruefung/bilder/a17"
mock("/__theme?w=DUNKEL"); mock("/__modus?w=voll")
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = kontext(b, 1440); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    pg.locator(".haupt-notch a", has_text="Aufgaben").click()
    for i in range(6): pg.screenshot(path=f"{D}/{PREFIX}-reiter-{i:02d}.png", clip={"x": 0, "y": 0, "width": 1440, "height": 500}); pg.wait_for_timeout(45)
    B.append("Adresse nach Klick: " + pg.url)
    ctx.close()
    ctx = kontext(b, 390); pg = ctx.new_page(); pg.on("pageerror", lambda e: f.append(str(e)))
    pg.goto(BASIS + "/", wait_until="load"); pg.wait_for_timeout(1500)
    k = pg.locator("button", has_text="Ablehnen")
    if k.count(): k.first.click(); pg.wait_for_timeout(200)
    cdp = ctx.new_cdp_session(pg)
    def t(typ, x, y): cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [] if typ == "touchEnd" else [{"x": x, "y": y}]})
    t("touchStart", 300, 420)
    for x in range(300, 180, -20): t("touchMove", x, 425); pg.wait_for_timeout(16)
    pg.screenshot(path=f"{D}/{PREFIX}-wisch-mitte.png")
    t("touchEnd", 180, 425); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{D}/{PREFIX}-wisch-ende.png")
    B.append("Adresse nach Wischen: " + pg.url)
    t("touchStart", 300, 420); t("touchMove", 270, 425); t("touchEnd", 270, 425); pg.wait_for_timeout(300)
    B.append("Adresse nach kurzem Wisch: " + pg.url)
    if f: B.append(f"JS: {f[:2]}")
    b.close()
print("\n".join(B))
