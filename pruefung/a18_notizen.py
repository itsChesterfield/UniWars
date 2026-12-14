"""FEA-175: Karten aus Markierungen in Notizen (Sammelaktion, Satz mit Rückgängig)."""
import os
from playwright.sync_api import sync_playwright
from audit import kontext, B, mock, BASIS, pruefen
D = "/home/claude/pruefung/bilder/a18"; os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    for thema in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={thema}"); mock("/__modus?w=voll")
        ctx = kontext(b, 1440); pg = ctx.new_page(); f = []; pg.on("pageerror", lambda e: f.append(str(e)))
        pg.goto(BASIS + "/notizen?id=no1", wait_until="load"); pg.wait_for_timeout(1800)
        k = pg.locator("button", has_text="Ablehnen")
        if k.count(): k.first.click(); pg.wait_for_timeout(200)
        knopf = pg.locator(".nk-karten")
        tag = thema.lower()
        if not knopf.count() or not knopf.is_visible(): B.append(f"{tag}: Knopf fehlt"); ctx.close(); continue
        vorher = knopf.is_disabled()
        # Zwei Stellen markieren
        for absatz in pg.locator(".md-flaeche p").all()[:2]:
            absatz.click(click_count=3); pg.wait_for_timeout(200)
            pg.locator(".al-leiste .al-knopf", has_text="Markieren").click(); pg.wait_for_timeout(200)
        pg.mouse.click(900, 140); pg.wait_for_timeout(300)
        print(tag, "vorher deaktiviert", vorher, "nachher deaktiviert", knopf.is_disabled(), "Titel", knopf.get_attribute("title"))
        pg.screenshot(path=f"{D}/notiz-kopf-{tag}.png", clip={"x": 215, "y": 60, "width": 1225, "height": 300})
        knopf.click(); pg.wait_for_timeout(1200)
        satz = pg.locator(".al-satz").inner_text() if pg.locator(".al-satz").count() else "-"
        print(tag, "Satz", satz.replace("\n", " | "))
        pg.screenshot(path=f"{D}/notiz-satz-{tag}.png")
        pruefen(pg, f"notiz {tag}")
        if f: B.append(f"{tag} JS: {f[:2]}")
        ctx.close()
    b.close()
print("BEFUNDE", B or "keine")
