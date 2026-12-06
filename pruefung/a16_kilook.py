"""Aufgabe 16: KI-Look messen. python3 a16_kilook.py [seiten] > ergebnis.txt
Zählt je Seite (beide Designs, 1440 px, Handy 390 px nur für die Leiste) sichtbare Elemente mit:
  pille   Ecken >= 100 px an Elementen, die breiter als hoch sind (Kreise wie Avatare zählen nicht)
  schein  box-shadow oder drop-shadow ohne Versatz mit Unschärfe > 0 (Lichtschein; reine Ringe 0 0 0 1px zählen nicht)
  ring    box-shadow-Ring 0 0 0 n px (nur zur Info, kein Verbot)
  mono    Schrift mit "Mono" in font-family, außer bei tickenden Zahlen (nur Ziffern und Doppelpunkt, Aufgabe 17)
  trenn   Trennlinie zwischen Listenzeilen (Rand oben oder unten an Geschwistern gleicher Art; Achsen zählen nicht, Aufgabe 17)
  text3ebene  Text in der Farbe Text 3 auf einer Ebene (Menü, Palette, Popover, Dialog, Lernkarte; dort gilt Text 2)
  riese   Text aus Ziffern mit Schriftgröße >= 64 px
  unschaerfe backdrop-filter oder filter mit blur
  gross   Text in Großbuchstaben per text-transform (Eyebrow)
  rund    stroke-linecap round an SVG-Symbolen (Lucide-Bauweise)
Ziel: pille, schein, mono, riese, unschaerfe, gross, rund, trenn, text3ebene überall 0."""
import sys, json
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS, SEITEN

MESSEN = r"""() => {
  const z = {pille:0, schein:0, ring:0, mono:0, riese:0, unschaerfe:0, gross:0, rund:0, trenn:0, text3ebene:0}, bsp = {};
  const probe = document.createElement('span'); probe.style.color = 'var(--text-3)';
  (document.querySelector('.dashboard') || document.body).appendChild(probe);
  const text3 = getComputedStyle(probe).color; probe.remove();
  const EBENE = '[role=menu],[role=listbox],[role=dialog],[role=tooltip],.ebene,.lernkarte';
  const ACHSE = /achse|jetzt|stunde|zeitband|tagesplan|zeitleiste/i;
  const linie = (w, st, c) => parseFloat(w) > 0 && st !== 'none' && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c);
  const merk = (k, el) => { z[k]++; if (!bsp[k]) bsp[k] = []; if (bsp[k].length < 4) bsp[k].push((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || el.tagName).toString().slice(0, 40)); };
  const sichtbar = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  for (const el of document.querySelectorAll('body *')) {
    if (!sichtbar(el)) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const rad = parseFloat(s.borderTopLeftRadius) || 0;
    if (rad >= 100 && r.width > r.height + 2) merk('pille', el);
    for (const sh of (s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/))) {
      const px = (sh.match(/-?[\d.]+px/g) || []).map(parseFloat);
      if (px.length >= 3 && px[0] === 0 && px[1] === 0 && px[2] > 0) merk('schein', el);
      else if (px.length >= 4 && px[0] === 0 && px[1] === 0 && px[2] === 0 && px[3] > 0) z.ring++;
    }
    if (/drop-shadow\(\S+ 0px 0px [1-9]/.test(s.filter)) merk('schein', el);
    if (/blur/.test(s.backdropFilter || '') || /blur/.test(s.filter)) merk('unschaerfe', el);
    if (s.textTransform === 'uppercase' && el.textContent.trim().length > 1 && el.children.length === 0) merk('gross', el);
    const eigenerText = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (eigenerText && /mono/i.test(s.fontFamily) && !/^[\d:]+$/.test(eigenerText)) merk('mono', el);
    const kl = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').toString();
    if (el.tagName === 'HR' && !ACHSE.test(kl)) merk('trenn', el);
    else if ((linie(s.borderTopWidth, s.borderTopStyle, s.borderTopColor) || linie(s.borderBottomWidth, s.borderBottomStyle, s.borderBottomColor)) && !ACHSE.test(kl) && el.parentElement) {
      const gleiche = [...el.parentElement.children].filter(c => c.tagName === el.tagName && c.className === el.className);
      if (gleiche.length >= 2 && r.width > 120) merk('trenn', el);
    }
    if (eigenerText && s.color === text3 && el.closest(EBENE)) merk('text3ebene', el);
    if (eigenerText && /^[\d\s.,:%+-]+$/.test(eigenerText) && parseFloat(s.fontSize) >= 64) merk('riese', el);
    if (el.tagName === 'svg' && el.getAttribute('stroke-linecap') === 'round') merk('rund', el);
  }
  return {z, bsp};
}"""

seiten = sys.argv[1].split(",") if len(sys.argv) > 1 else SEITEN
summe = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    mock("/__modus?w=voll")
    for theme in ("DUNKEL", "HELL"):
        mock(f"/__theme?w={theme}")
        for breite in (1440, 390):
            ctx = kontext(b, breite); pg = ctx.new_page()
            for s in (seiten if breite == 1440 else ["/"]):
                pg.goto(BASIS + s, wait_until="load"); pg.wait_for_timeout(1400)
                k = pg.locator("button", has_text="Ablehnen")
                if k.count(): k.first.click(); pg.wait_for_timeout(200)
                e = pg.evaluate(MESSEN)
                print(f"{theme:6} {breite} {s:32} " + " ".join(f"{k}={v}" for k, v in e["z"].items()) + "  " + json.dumps(e["bsp"], ensure_ascii=False))
                for k, v in e["z"].items(): summe[k] = summe.get(k, 0) + v
            ctx.close()
    b.close()
print("SUMME " + " ".join(f"{k}={v}" for k, v in summe.items()))
