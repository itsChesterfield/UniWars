# Prüfwerkzeuge UniVerse (Branch wird nie gemergt)

Einrichten in einer neuen Sitzung (Repo liegt in /home/claude/uniwars):

    cd /home/claude/uniwars && git fetch -q origin werkzeuge/pruefung && mkdir -p /home/claude/wz && git archive FETCH_HEAD | tar -x -C /home/claude/wz && bash /home/claude/wz/einrichten.sh && bash /home/claude/pruefung/start.sh

Danach in /home/claude/pruefung:
- `python3 audit.py`: Rundgang 22 Seiten, beide Designs, 1440 und 390, axe, Querscrollen, Tippziele, abgeschnittene Texte. Ausgabe „keine Befunde“ oder Liste. `BILDER=0` ohne Fotos.
- Bereichsskripte mit Fotos in `bilder/` (`PREFIX=x python3 <skript>.py`): `klausur.py` (Klausurphase), `hub2.py` (Seitenleiste, Zeitband), `meld.py` (Meldungen), `rueck.py` (Rückfragen), `klein.py`, `woche.py`, `app.py` (installierbare App), `ende.py` (Kapitelleiste bei offenem Studio, Umbruch im Bereichskopf, Idee-Flagge; `BREITEN=1440` nur eine Breite), `fach.py` (Fach-Menü: wählen, in den nächsten Bereich mitnehmen, Hub ungefiltert; Fotos von Mindmap, Karteikarten, Noten, Präsentationen, Literatur, Transkription, Termine).
- Hallmark: `bash hm.sh <repo> <dateien>` je Datei FAIL/REFLEX/WARN; Vergleich mit main: `git worktree add /tmp/main origin/main`, dann `hm.sh /tmp/main ...`; Details `BASIS=/tmp/main python3 hmdiff.py <datei>`.
- `cssweg.py <datei> <regex>`: CSS-Regeln entfernen, deren Selektoren alle passen.

Ersatz-Server `mock.py` (Supabase-Auth und PostgREST) auf 127.0.0.1:54321. Schalter:
`/__modus?w=voll|leer|kaputt`, `/__theme?w=HELL|DUNKEL|SYSTEM`, `/__leiste?w=offen|hover|zu|auto|aus`, `/__klausur?w=an|aus|abgelehnt`, `/__langsam?ms=1500`, `/__einmal401?t=<tabelle>`.

Nach einem Sandbox-Neustart: `BAUEN=0 bash /home/claude/pruefung/start.sh`.
Neue oder geänderte Skripte hier einchecken (eigener Commit auf diesem Branch, normaler Push).

## Aufgabe 14 Bereichskonzepte (1.12.)
- `a14_seiten.py` (Fotos beliebiger Seiten, `PREFIX`, `SEITEN`), je Bereich ein Skript mit Bilderfolge: `a14_fokus.py`, `a14_hub.py`, `a14_noten.py`, `a14_aufgaben.py`, `a14_termine.py`, `a14_mindmap.py`, `a14_notizen.py`, `a14_fortschritt.py`, `a14_lernraum.py`, `a14_pdf.py`, `a14_praes.py`, `a14_literatur.py`, `a14_trans.py` (Fake-Mikrofon), `a14_dateiablage.py`. Bilder in `bilder/a14/`.
- Ersatz-Server neu: echtes PDF mit Textebene (Datei `00000000-0000-4000-8000-0000000000d5`, Fach f1), Speicher liest Objekte und signierte Uploads, `info`; Einfügen in `pdf_markierung`, `kk_stapel`, `literatur_quelle`, `datei` gibt die Zeile zurück; Crossref-Ersatz unter `/crossref/works/<doi>` (bekannt: 10.1007/978-3-662-61532-4); Transkript tr1 mit Absätzen samt `teil`.
- `start.sh` setzt `LITERATUR_DOI_BASIS` auf den Crossref-Ersatz.
- Noch nicht im Ersatz: Ändern (PATCH) gibt keine Zeile zurück, darum meldet Verschieben in der Dateiablage dort einen Fehler.

## Aufgabe 15 Karteikarten (2.12.)
- Ersatz-Server: `/__kk?w=viel` schaltet 9 Stapel mit rund 100 Karten in allen Lernständen, zwei Quiz mit Versuchen und eingebettetem Fach je Stapel ein (`w=normal` zurück). Standard bleibt der kleine Satz.
- `a15.py`: Fotos mit Schritten (`A15_SEITE`, `A15_THEMA`, `A15_BREITE`, `A15_NAME`, `A15_GANZ`, `A15_SCHRITTE` wie `warte:800;taste:Space;klick:.kk-bewert.haupt;serie:12:50;foto;js:...;tippe:...`), Bilder in `bilder/a15/`. Bilderfolge zum GIF: `convert -delay 8 -loop 0 <name>-serie-*.png x.gif`.
- `a15_hart.py`: sucht in einer Runde die Karte, die nicht sitzen will, und fotografiert Hinweis, Dialog und Stapelansicht.
- Abrufart vorab setzen: `js:localStorage.setItem('universe-kk-abrufart-k3','luecke');js:location.reload()`.

## Aufgabe 16 Neudesign (5.12.)
- `a16_kilook.py [seiten]`: KI-Look-Messung je Seite (beide Designs, 1440, dazu Hub am Handy): Pillen, Lichtschein (ohne reine Ringe), Mono, Riesenzahlen ab 64 px, Unschärfe, Großbuchstaben, runde Symbolenden. Letzte Zeile `SUMME`. Ziel nach 16e: alles außer `ring` 0.
- Ergebnisse in `messung/`: `vorher.txt` (main 488fb86: pille 425, mono 382, riese 42, unschaerfe 48, rund 1440), `nach-16a.txt`, `nach-16b.txt` (alles 0 außer riese 42), `nach-16c.txt` (riese 34), `nach-16e-kopf.txt` (alles 0).
- `a16_leiste.py`: Seitenleiste schmal (1100), ausgeklappt (1440), Handy-Leiste (390), beide Designs, nur sichtbarer Ausschnitt; Bilder in `bilder/a16/`.

## Aufgabe 17 Modernes Design (6.12.)
- `einrichten.sh` kopiert jetzt auch `pruefung/messung` (vorher brach `cp` ohne `-r` ab).
- Schrift-Ersatz kennt Atkinson Hyperlegible Next und Mono (`@fontsource-variable/atkinson-hyperlegible-*`).
- `a16_kilook.py`: Mono zählt nicht bei tickenden Zahlen (nur Ziffern und Doppelpunkt); neu `trenn` (Trennlinien zwischen Listenzeilen, Achsen ausgenommen) und `text3ebene` (Text 3 auf Menü, Palette, Popover, Dialog, Lernkarte). Ziel überall 0.
- `messung/a17-1a.txt`: nach Token-PR alles 0 außer `trenn=83` (Hub-Spalte, Fachzeilen, Einstellungen, Listen; Abbau in Hub-PR und 16e-Rest).

## Aufgabe 17, Schritt 4 und 5 (6.12., nachmittags)
- Ersatz-Server: PATCH auf `todo`, `pruefung`, `deadline` wird gemerkt (Einplanen, Ergebnis, Abhaken); `/__modus` setzt zurück. Neue Aufgabe `t4` „Folien fürs Referat sortieren“, heute fällig ohne Uhrzeit (für „Einplanen“).
- `a17_freude.py`: Bilderfolgen Aufgabe erledigt, Abgabe raus, Einplanen, Bestanden; `A17_UHR=2026-12-06T17:30 MODUS=leer` für den freien Abend; `THEMA`, `BREITE`, `PREFIX`.
- `a17_anpassen.py`: Hub anpassen (Modus, Ausblenden, Umordnen, Fertig, Zurücksetzen) mit Rundgang im Modus.
- `a17_uebergang.py`: Reiterwechsel bei 1440 und Wischen am Handy über CDP-Touch (390).

## Aufgabe 17, Schritt 5b (6.12., abends)
- Ersatz-Server: POST auf `pruefung`, `deadline`, `todo`, `note` gibt die Zeile zurück und merkt sie; DELETE mit `id=eq.` löscht neu angelegte Zeilen (Rückgängig).
- `a17_palette.py`: Eingabe für alles (Eintritt, Erkannt, Anlegen, Satz mit Rückgängig, Fach fehlt, Termin, Aufgabe, Suche); `THEMA`, `BREITE`, `PREFIX`, `REDUZIERT=1`.
- `a17_lernrunde.py`: Lernrunde (Fokus, Quelle, Bewertungen, Abschluss mit Bilderfolge); `WERTUNG=3,4,2`, `THEMA`, `BREITE`, `REDUZIERT=1`. Ersatz-Server: Karte kk1 hat eine Quelle-Notiz.
- `a17_notizen.py`: Notizen (Lesefläche, Auswahl-Leiste, Markieren, Karte daraus); Notiz `no1`. Ersatz-Server: POST auf `kk_karte` gibt die Zeile zurück.
