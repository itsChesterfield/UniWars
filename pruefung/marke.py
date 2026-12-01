"""Markenprobe 1.12.: Schrift, Material, Farbe als eingespieltes CSS. python3 marke.py"""
import base64
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
F = "/home/claude/schriften/node_modules/"
def ff(fam, pfad, extra=""):
    d = base64.b64encode(open(F + pfad, "rb").read()).decode()
    return f"@font-face{{font-family:'{fam}';src:url(data:font/woff2;base64,{d}) format('woff2');font-weight:100 900;{extra}}}"
SCHRIFT = ff("Fraunces", "@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2") + ff("Hanken", "@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2")
KORN = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")"
CSS = SCHRIFT + """
/* Schrift: Display-Serif mit optischer Größe für alles Große, ruhige Grotesk für Text */
:root{--font-body:'Hanken',system-ui,sans-serif}
body,button,input,select,textarea{font-family:'Hanken',system-ui,sans-serif}
.bk-titel,.bk-lage,.bue-lage,.bk-zahl,.bue-tag,.bk-name h1{font-family:'Fraunces',serif!important;font-variation-settings:'opsz' 144,'SOFT' 30,'WONK' 0;letter-spacing:-.02em}
.bk-titel,.bue-lage,.bk-lage{font-weight:420!important}
.bk-zahl,.bue-tag{font-weight:300!important;font-feature-settings:'onum' 1,'lnum' 0;letter-spacing:-.04em}
.bk-lage .akzent,.bue-lage .akzent{font-style:italic;font-variation-settings:'opsz' 144,'SOFT' 100}
.abschnitt-titel,.fach-gruppe-kopf h3{font-family:'Fraunces',serif;font-weight:500;font-variation-settings:'opsz' 36;letter-spacing:-.01em}
.zahl,.mono,.entry-countdown-wert{font-family:'Hanken',system-ui,sans-serif!important;font-variant-numeric:tabular-nums}
/* Nacht: Blau-Schwarz, Licht, Korn, Haarlinie oben auf der Fläche */
[data-theme="nacht"]{--grund:#04060b;--flaeche:#080b13;--flaeche-2:#0e131e;--flaeche-3:#151b29;--linie:rgba(190,205,255,.075);--linie-2:rgba(190,205,255,.13);--text:#ece8df;--text-2:#a9adb8;--text-3:#878c99;--akzent:#d9b26a;--akzent-text:#e3c07e}
[data-theme="nacht"] .arbeitsflaeche{background:
 radial-gradient(1px 1px at 12% 18%, rgba(255,250,235,.4), transparent 60%),radial-gradient(1px 1px at 37% 9%, rgba(255,255,255,.25), transparent 60%),
 radial-gradient(1.5px 1.5px at 63% 22%, rgba(255,235,200,.35), transparent 60%),radial-gradient(1px 1px at 84% 12%, rgba(255,255,255,.28), transparent 60%),
 radial-gradient(1px 1px at 91% 31%, rgba(255,255,255,.2), transparent 60%),
 radial-gradient(1200px 560px at 70% -14%, rgba(110,135,255,.10), transparent 70%),radial-gradient(800px 460px at 4% 112%, rgba(217,178,106,.07), transparent 70%),var(--flaeche);
 background-size:100% 340px,100% 340px,100% 340px,100% 340px,100% 340px,auto,auto,auto;background-repeat:no-repeat;box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 0 0 1px rgba(190,205,255,.06)}
.arbeitsflaeche{position:relative;isolation:isolate}
.arbeitsflaeche::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:""" + KORN + """;opacity:.035;mix-blend-mode:overlay;border-radius:inherit;z-index:50}
/* Hell: Papier und Tinte, Gold als Markenfarbe auch hier */
[data-theme="hochschule"]{--grund:#ece8df;--flaeche:#f8f5ef;--flaeche-2:#f1ede4;--flaeche-3:#e8e3d8;--linie:rgba(40,32,18,.09);--linie-2:rgba(40,32,18,.16);--text:#16181d;--text-2:#55585f;--text-3:#73767c;--akzent:#1b2236;--akzent-text:#8a6420}
[data-theme="hochschule"] .knopf.haupt{background:#16181d;color:#f3e6c8}
[data-theme="hochschule"] .arbeitsflaeche{box-shadow:0 0 0 1px rgba(40,32,18,.08),0 30px 60px -40px rgba(40,32,18,.35)}
/* Gold sparsam */
.knopf.neben{background:color-mix(in srgb,var(--text) 7%,transparent);color:var(--text)}
.kk-faellig,.kk-faellig.an{background:none;padding-inline:0}
.kk-faellig.an{color:var(--akzent-text)}
/* Kopf: Knöpfe gleich hoch, unten bündig mit dem Satz */
.bk:has(.fach-menue) .bk-text{grid-column:5 / span 4}
.bk-aktionen:has(.fach-menue){grid-column:9 / span 4;flex-direction:row-reverse;flex-wrap:nowrap;justify-content:flex-start;align-self:end;align-items:center;padding-bottom:var(--space-1)}
.bk-aktionen .fach-menue > .knopf{height:40px;padding-inline:var(--space-4);font-size:var(--text-md)}
/* Mittlere Ebene */
.entry-row{padding-block:var(--space-4)}
.entry-title{font-size:var(--text-lg)}
/* Marke */
.rmarke{width:auto!important;height:auto!important;display:flex!important;align-items:center;gap:10px;padding:6px 8px;color:var(--akzent-text)}
.rmarke svg{width:24px;height:24px}
.rmarke::after{content:"uni";font:500 21px/1 'Fraunces',serif;font-variation-settings:'opsz' 72;letter-spacing:-.02em;color:var(--akzent-text)}
.rmarke::before{content:"Verse";order:3;margin-left:-10px;font:500 21px/1 'Fraunces',serif;font-variation-settings:'opsz' 72;letter-spacing:-.02em;color:var(--text)}
"""
FOTOS = [("hub", "/", "DUNKEL"), ("karteikarten", "/karteikarten", "DUNKEL"), ("karteikarten-hell", "/karteikarten", "HELL"), ("hub-hell", "/", "HELL"), ("noten", "/noten", "DUNKEL"), ("workstation", "/work-station", "DUNKEL")]
with sync_playwright() as p:
    b = p.chromium.launch(); mock("/__modus?w=voll")
    for name, pfad, design in FOTOS:
        mock(f"/__theme?w={design}")
        ctx = kontext(b, 1440); pg = ctx.new_page(); pg.set_viewport_size({"width": 1440, "height": 900})
        pg.goto(BASIS + pfad, wait_until="load"); pg.wait_for_timeout(2400)
        k = pg.locator("button", has_text="Ablehnen")
        if k.count(): k.first.click(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"bilder/konzept/m-{name}-vor.png")
        pg.add_style_tag(content=CSS); pg.wait_for_timeout(1200)
        pg.screenshot(path=f"bilder/konzept/m-{name}-nach.png")
        ctx.close()
