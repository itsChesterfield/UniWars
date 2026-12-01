"""Gestaltungs-Konzepte 1.12.: CSS einspielen, vorher/nachher fotografieren. python3 konzept.py"""
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
K = {
 "nachthimmel": """
[data-theme="nacht"]{--grund:#05070d;--flaeche:#090c15;--flaeche-2:#0f1420;--flaeche-3:#161d2c;--linie:rgba(170,190,255,.08);--linie-2:rgba(170,190,255,.14);--text-2:#a7aec0;--text-3:#878fa3;--hover:rgba(170,190,255,.05)}
[data-theme="nacht"] .arbeitsflaeche{background:
 radial-gradient(1px 1px at 12% 18%, rgba(255,255,255,.35), transparent 60%),
 radial-gradient(1px 1px at 37% 9%, rgba(255,255,255,.22), transparent 60%),
 radial-gradient(1.5px 1.5px at 63% 22%, rgba(255,240,210,.30), transparent 60%),
 radial-gradient(1px 1px at 84% 12%, rgba(255,255,255,.25), transparent 60%),
 radial-gradient(1px 1px at 91% 31%, rgba(255,255,255,.18), transparent 60%),
 radial-gradient(1px 1px at 27% 34%, rgba(255,255,255,.14), transparent 60%),
 radial-gradient(1200px 560px at 70% -14%, rgba(110,135,255,.11), transparent 70%),
 radial-gradient(800px 460px at 4% 112%, rgba(232,190,106,.06), transparent 70%),
 var(--flaeche);background-size:100% 340px,100% 340px,100% 340px,100% 340px,100% 340px,100% 340px,auto,auto,auto;background-repeat:no-repeat}
""",
 "kopfreihe": """
.bk:has(.fach-menue) .bk-text{grid-column:5 / span 5}
.bk-aktionen:has(.fach-menue){grid-column:10 / span 3;flex-direction:row-reverse;flex-wrap:nowrap;justify-content:flex-start;align-self:center;align-items:center}
""",
 "mittelebene": """
.entry-row{padding-block:var(--space-4)}
.entry-title{font-size:var(--text-lg);letter-spacing:-.01em}
.entry-meta{font-size:var(--text-sm)}
.abschnitt-titel{font-size:var(--text-xl);letter-spacing:-.015em}
.fach-gruppe-kopf h3{font-size:var(--text-lg)}
""",
 "goldsparsam": """
.knopf.neben{background:color-mix(in srgb,var(--text) 7%,transparent);color:var(--text)}
.knopf.neben:hover{background:color-mix(in srgb,var(--text) 11%,transparent)}
.kk-faellig.an{background:none;color:var(--akzent-text);padding-inline:0}
.kk-faellig{background:none;padding-inline:0}
""",
 "marke": """
.rmarke{width:auto!important;height:auto!important;display:flex!important;align-items:center;gap:10px;padding:6px 8px;color:var(--akzent-text)}
.rmarke svg{width:26px;height:26px}
.rmarke::after{content:"uniVerse";font:650 19px/1 var(--font-body);letter-spacing:-.03em;color:var(--text)}
""",
 "galerie": """
[data-theme="hochschule"] .objekt-galerie{background:var(--flaeche-2);padding:var(--space-6);border-radius:var(--radius-l)}
.galerie-vorschau{box-shadow:0 0 0 1px var(--linie),0 10px 28px -14px var(--schatten)}
""",
}
FOTOS = [
 ("nachthimmel", "/", "DUNKEL", ["nachthimmel"]),
 ("nachthimmel-kk", "/karteikarten", "DUNKEL", ["nachthimmel"]),
 ("kopfreihe", "/karteikarten", "HELL", ["kopfreihe"]),
 ("mittelebene", "/lernraum", "HELL", ["mittelebene"]),
 ("goldsparsam", "/karteikarten", "DUNKEL", ["goldsparsam"]),
 ("marke", "/", "DUNKEL", ["marke"]),
 ("galerie", "/praesentationen", "HELL", ["galerie"]),
 ("alles-nacht", "/karteikarten", "DUNKEL", ["nachthimmel", "kopfreihe", "mittelebene", "goldsparsam", "marke"]),
 ("alles-hell", "/notizen", "HELL", ["kopfreihe", "mittelebene", "goldsparsam", "marke"]),
]
with sync_playwright() as p:
    b = p.chromium.launch()
    mock("/__modus?w=voll")
    for name, pfad, design, keys in FOTOS:
        mock(f"/__theme?w={design}")
        ctx = kontext(b, 1440); pg = ctx.new_page(); pg.set_viewport_size({"width": 1440, "height": 900})
        pg.goto(BASIS + pfad, wait_until="load"); pg.wait_for_timeout(2400)
        k = pg.locator("button", has_text="Ablehnen")
        if k.count(): k.first.click(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"bilder/konzept/{name}-vor.png")
        pg.add_style_tag(content="".join(K[x] for x in keys)); pg.wait_for_timeout(700)
        pg.screenshot(path=f"bilder/konzept/{name}-nach.png")
        ctx.close()
