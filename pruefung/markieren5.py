"""Tester-Befunde 1.12. einzeichnen. python3 markieren5.py -> bilder/t5-*.png"""
from playwright.sync_api import sync_playwright
from audit import kontext, mock, BASIS
HELFER = open("/home/claude/pruefung/markieren.py").read().split('HELFER = r"""')[1].split('"""')[0]
OUT = "/home/claude/pruefung/bilder"
# name, pfad, breite, design, vorher (JS oder Taste), marken
S = [
 ("1-workstation-handy", "/work-station", 390, "HELL", None, [
   ("[...__q('.ws-fach select')]", "1 läuft über den Rand")]),
 ("2-flagge-handy", "/dateiablage", 390, "HELL", None, [
   ("[...__q('.idee-flagge')]", "2 Flagge liegt auf ⋯"),
   ("[...__q('.dat-ordner button, .dat-ordner a, .dat-ordner li')].slice(0,8)", "10 abgeschnitten")]),
 ("2-flagge-desktop", "/transkription", 1440, "DUNKEL", "window.scrollTo(0, 400)", [
   ("[...__q('.idee-flagge')]", "2 Flagge auf „Neuer Podcast“")]),
 ("3-rot-aufgaben", "/aufgaben", 1440, "DUNKEL", None, [
   ("[...__q('.entry-countdown-dringend')]", "3 gleiches Rot wie überfällig")]),
 ("4-zuletzt-tabellen", "/tabellen", 1440, "DUNKEL", None, [
   ("[...__q('.bk-lage')]", "4 größter Text, nicht klickbar"),
   ("[...__q('.objekt-liste .entry-row')].slice(0,1)", "4 derselbe Eintrag direkt darunter")]),
 ("5-notizen-leer", "/notizen", 1440, "DUNKEL", None, [
   ("__t('Keine Notiz geöffnet.', 'p,h2,h3,div,span,b,strong').slice(0,1).map(e => e.parentElement)", "5 leer, obwohl die letzte Notiz bekannt ist")]),
 ("6-doppelt-workstation", "/work-station", 1440, "DUNKEL", None, [
   ("[...__q('.bk-zahl-block')]", "6 145 Minuten"),
   ("__tb('Heute gelernt', 'h2,h3,div,p').slice(0,1)", "6 dasselbe als 2 h 25 min")]),
 ("7-hub-zahl", "/", 1440, "DUNKEL", None, [
   ("[...__q('.bue-datum')].slice(0,1)", "7 „1“ ist hier das Datum, sonst eine Anzahl")]),
 ("8-lernen-handy", "/karteikarten/k1/lernen", 390, "HELL", "KEY:Space", [
   ("__tb('Nicht verstanden', 'p,div')", "8 Tastenkürzel am Handy"),
   ("__tb('1 T', 'span,small,div').slice(0,2)", "8 „T.“ heißt Tage")]),
 ("8-lernstand", "/karteikarten/k1", 1440, "DUNKEL", None, [
   ("__t('Jung','span,div,p').concat(__t('Sicher','span,div,p')).concat(__t('Lernen','span,div,p'))", "8 Anki-Begriffe")]),
 ("9-suche", "/", 1440, "HELL", None, [
   ("[...__q('kbd')].slice(0,2)", "9 liest sich wie „Strg 0“")]),
 ("11-pdf-ordner", "/pdf-reader", 1440, "HELL", None, [
   ("__tb('Entwicklungspsy', 'div,span,p,strong,b').slice(0,1).map(e => e.closest('a,button,li,div'))", "11 vier Zeilen Silbentrennung")]),
 ("13-reiter-handy", "/aufgaben", 390, "HELL", None, [
   ("[...__q('[role=tablist], .haupt-notch, nav.notch')].slice(0,1)", "13 beginnt mitten im Wort")]),
]
with sync_playwright() as p:
    b = p.chromium.launch()
    mock("/__modus?w=voll")
    for name, pfad, breite, design, vorher, marken in S:
        mock(f"/__theme?w={design}")
        ctx = kontext(b, breite); pg = ctx.new_page(); pg.set_viewport_size({"width": breite, "height": 900 if breite > 600 else 844})
        pg.goto(BASIS + pfad, wait_until="load"); pg.wait_for_timeout(2600)
        k = pg.locator("button", has_text="Ablehnen")
        if k.count(): k.first.click(); pg.wait_for_timeout(200)
        if vorher:
            if vorher.startswith("KEY:"): pg.keyboard.press(vorher[4:])
            else: pg.evaluate(vorher)
            pg.wait_for_timeout(900)
        pg.evaluate(HELFER)
        for ausdruck, label in marken:
            n = pg.evaluate(f"() => {{ try {{ const e = ({ausdruck}).filter(Boolean); __m(e, {label!r}); return e.length; }} catch (x) {{ return 'FEHLER ' + x; }} }}")
            print(name, label[:24], n)
        pg.screenshot(path=f"{OUT}/t5-{name}.png")
        ctx.close()
