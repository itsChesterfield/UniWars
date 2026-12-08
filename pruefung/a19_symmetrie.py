"""Aufgabe 19: Symmetrie der Kopfleiste und Inhaltsränder je Seite.
Misst Eingabe für alles, Notch, Inhaltsrand (Titel), Überlappung in der Kopfleiste und die Flagge.
Aufruf: python3 a19_symmetrie.py [seiten mit Komma]  (BREITEN=1440,1280,1920)"""
import os, sys
from playwright.sync_api import sync_playwright
from audit import kontext, BASIS, mock
SEITEN = (sys.argv[1].split(",") if len(sys.argv) > 1 else
          ["/", "/termine", "/aufgaben", "/noten", "/fortschritt", "/faecher", "/karteikarten", "/notizen", "/work-station", "/lernraum", "/dateiablage", "/literaturverwaltung", "/chat"])
BREITEN = [int(x) for x in os.environ.get("BREITEN", "1440,1280,1920").split(",")]
OHNE_FLAGGE = {"/lernraum"}  # kein Wert in IDEE_HUBS (Datenbank, Max)
JS = """() => {
  const b = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? r : null; };
  const k = b('.kopfleiste'), e = b('.eingabe-alles'), n = b('.haupt-notch');
  const kl = document.querySelector('.kopfleiste'); const pl = parseFloat(getComputedStyle(kl).paddingLeft);
  const titel = b('.bk-titel') || b('.tisch-satz');
  const teile = [...document.querySelectorAll('.kopf-links > *, .kopf-rechts > *, .kopf-rechts .status > *')].map(x => x.getBoundingClientRect()).filter(r => r.width);
  const ueber = e ? teile.filter(r => r.right > e.left + 1 && r.left < e.right - 1).length : 0;
  const breit = document.documentElement.scrollWidth > innerWidth;
  return { mitte: k ? (k.left + k.right) / 2 : null, eingabe: e ? (e.left + e.right) / 2 : null, notch: n ? (n.left + n.right) / 2 : null,
           eingabeBreite: e ? e.width : null, notchBreite: n ? n.width : null, rand: k ? k.left + pl : null, titel: titel ? titel.left : null,
           ueber, breit, flagge: !!document.querySelector('.idee-flagge'), heute: !!b('.kopfleiste .heute') };
}"""
befunde = []
mock("/__theme?w=DUNKEL"); mock("/__modus?w=voll")
with sync_playwright() as p:
    br = p.chromium.launch()
    for w in BREITEN:
        ctx = kontext(br, w); pg = ctx.new_page(); pg.set_viewport_size({"width": w, "height": 900})
        for s in SEITEN:
            pg.goto(BASIS + s, wait_until="load"); pg.wait_for_timeout(1500)
            k = pg.locator("button", has_text="Ablehnen")
            if k.count(): k.first.click(); pg.wait_for_timeout(150)
            pg.mouse.move(w - 5, 895); pg.wait_for_timeout(300)
            m = pg.evaluate(JS)
            tag = f"{w} {s}"
            if m["eingabe"] is not None and abs(m["eingabe"] - m["mitte"]) > 1: befunde.append(f"{tag}: Eingabe {m['eingabe']:.0f}, Mitte {m['mitte']:.0f}")
            if m["notch"] is not None and m["eingabe"] is not None and abs(m["notch"] - m["eingabe"]) > 1: befunde.append(f"{tag}: Notch {m['notch']:.0f} gegen Eingabe {m['eingabe']:.0f}")
            if m["notchBreite"] and m["eingabeBreite"] and abs(m["notchBreite"] - m["eingabeBreite"]) > 1: befunde.append(f"{tag}: Breite Notch {m['notchBreite']:.0f}, Eingabe {m['eingabeBreite']:.0f}")
            if m["titel"] is not None and abs(m["titel"] - m["rand"]) > 1: befunde.append(f"{tag}: Titel bei {m['titel']:.0f}, Rand {m['rand']:.0f}")
            if m["ueber"]: befunde.append(f"{tag}: {m['ueber']} Teile der Kopfleiste über der Eingabe")
            if m["breit"]: befunde.append(f"{tag}: Seite breiter als das Fenster")
            if not m["flagge"] and s not in OHNE_FLAGGE: befunde.append(f"{tag}: keine Flagge")
            if not m["heute"]: befunde.append(f"{tag}: kein Datum")
        ctx.close()
    br.close()
print("\n".join(befunde) or "keine Befunde")
print(f"SUMME symmetrie={len(befunde)}")
