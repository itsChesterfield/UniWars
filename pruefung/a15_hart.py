import sys
sys.path.insert(0, "/home/claude/pruefung")
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
mock("/__theme?w=DUNKEL"); mock("/__modus?w=voll"); mock("/__kk?w=viel")
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = kontext(b, 1440); pg = ctx.new_page(); f=[]
    pg.on("pageerror", lambda e: f.append(str(e)))
    gefunden = False
    for st in ("k3", "k1"):
        pg.goto(BASIS + f"/karteikarten/{st}/lernen", wait_until="load"); pg.wait_for_timeout(1500)
        for i in range(25):
            pg.keyboard.press("Space"); pg.wait_for_timeout(450)
            if pg.locator(".kk-hartnaeckig").count():
                gefunden = True; break
            pg.keyboard.press("3"); pg.wait_for_timeout(900)
        if gefunden: break
    print("gefunden", gefunden)
    pg.screenshot(path="/home/claude/pruefung/bilder/a15/h-runde.png")
    pg.locator(".kk-hartnaeckig button").click(); pg.wait_for_timeout(800)
    pg.screenshot(path="/home/claude/pruefung/bilder/a15/h-dialog.png")
    pg.locator(".kk-verbessern .segment button", has_text="Teilen").click(); pg.wait_for_timeout(500)
    pg.screenshot(path="/home/claude/pruefung/bilder/a15/h-teilen.png")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    pg.goto(BASIS + "/karteikarten/k3", wait_until="load"); pg.wait_for_timeout(1200)
    pg.screenshot(path="/home/claude/pruefung/bilder/a15/h-stapel.png", full_page=True)
    print(f[:3]); b.close()
