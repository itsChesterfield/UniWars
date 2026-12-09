# DESIGN.md – UniVerse

Verbindliche Gestaltungsregeln für UniVerse (Repo: UniWars). Stand 6.12.2026 (Aufgabe 17 „Modernes Design“, auf Aufgabe 16 aufbauend), entschieden von Didi Romrod.
Diese Datei ist die Quelle für Menschen und für KI-Werkzeuge: Wer UI baut, hält sich an diese Datei und bringt keinen eigenen Geschmack ein.

**Referenz zum Anklicken:** `docs/design/b3-dummy/index.html` (im Browser öffnen, unten links „Testwerkzeuge“ für Ladezeit, Leer, Fehler, Offline und Abmelden).
**Umsetzungsplan:** `docs/design/umsetzung.md`.

## 1. Grundsätze
- Moderner, besser und einfacher als die Konkurrenz, bei mehr Funktionen.
- Eigenständig, nicht nach Vorlage oder „KI-Look“. Bewährte Muster anerkannter Apps (Linear, Raycast, Notion, iOS) statt Experimente.
- **Schreibtisch statt Plakat** (Aufgabe 16): Zahlen stehen im Satz, nie als Schmuck; Auswahl zeigt ein Strich; gefüllt ist nur der Hauptknopf.
- **Begründung als Pflicht:** Jede Änderung an dieser Datei nennt den Befund, den sie behebt. Die Befunde vom 4.12.2026 (Messung auf 9 Seiten der Live-App) sind unten mit B1 bis B7 zitiert:
  B1 Riesenzahlen als Schmuck, B2 Kapitelleiste mit 01/02, B3 Symbole in Lucide-Bauweise, B4 Pillen überall, B5 Lichtschein, B6 Fast-Schwarz mit warmem Gold (in Aufgabe 17 neu bewertet: der Marker ist Gold an allem, nicht der dunkle Grund), B7 Milchglas-Leiste, Mono für Labels, lockere Leerzustände. Aufgabe 17 stützt sich zusätzlich auf die Recherchen vom 5. und 6.12. (`claude/universe-design-grundlagen.md`).
- Normale Groß- und Kleinschreibung überall, auch in der Wortmarke „UniVerse“.
- Texte ohne Gedankenstriche, Mittelpunkt-Ketten und Emojis, auch außerhalb der App (Google-Kalender-Einträge: „Prüfung: …“, „Abgabe: …“). Einzige Ausnahme ist der Browser-Tab-Titel „Bereich · UniVerse“: ein einzelner Trenner, keine Kette.
- Jede Prüfung mit Hallmark (`sloplint --scope app`): 0 FAIL, 0 WARN.

## 2. Designs (Themes)
Zwei Designs mit denselben Rollen, beide ohne Fotos. Farben nur über Token nach Funktion (`globals.css` oben), nie feste Werte in Komponenten. Die alten Namen (`--grund`, `--akzent`, `--linie`, `--f1` …) zeigen auf die neuen, bis die Bereiche umgestellt sind. Werte und Messungen: `claude/universe-design-grundlagen.md` §8 im Projekt.

| Rolle (Token) | Sternenhimmel (dunkel, warm) | Hochschule (hell) |
|---|---|---|
| Rahmen `--rahmen` (Seitenleiste, Rand) | #0A0907 | #EFEFEC |
| Fläche `--flaeche` (Arbeitsfläche) | #11100E | #FFFFFF |
| Karte `--karte` / Hover `--flaeche-hover` | #161513 / #1A1917 | #F7F7F5 / #F1F1EE |
| Ebene `--ebene` (Menü, Palette, Popover) | #1D1C1A | #FFFFFF mit Schatten |
| Text `--text` / `-2` / `-3` | #EEEDEA / #A6A49F / #84827D | #1A1B1E / #55575C / #686B71 |
| Ränder `--rand` / `-hover` / `-aktiv` / `-eingabe` | Weiß 6 / 10 / 16 / 34 % | Schwarz 7 / 11 / 18 / 42 % |
| Handeln `--handeln` / `--auf-handeln` (Hauptknopf) | #EEEDEA / #11100E, Unterkante `--handeln-kante` | #1A1B1E / #FFFFFF |
| Nebenknopf `--neben` / `--neben-hover` | Weiß 6 / 10 % | Schwarz 5 / 8 % |
| Zeit `--zeit` / `--zeit-text` | oklch(0.86 0.12 90) ≈ #EFCE6F | Linie ≈ #B07A00, Text ≈ #8A5A00 |

- **Helligkeit statt Schatten:** Je höher die Ebene, desto heller. Nur schwebende Ebenen haben Rand 10 %, Schatten (`--ebene-schatten`) und oben 1 px Licht 5 % (`--ebene-licht`).
  - *Begründung:* Apple HIG (base und elevated) und Linears Refresh (12.3.2026) trennen Ebenen über Helligkeit. Schatten auf dunklem Grund sieht man kaum, Lichtkanten auf jeder Karte sind der Raycast-Klon (Recherche 5.12.).
- **Warm, nah an Schwarz** (OKLCH Chroma 0,004, Farbton 70). Nachtblau `#0F1422` und Bricolage sind ersetzt.
  - *Begründung:* Didi 5. und 6.12. Fast-Schwarz ist erst mit einem grellen Einzelakzent ein KI-Marker (Anthropic-Skill, Bündel 2); bei uns handelt Hell, Gold hat eine enge Bedeutung, Fächer bilden eine Datenebene. Linears `theme-color` ist `#08090a`; der warme Ton hält Abstand. Lernen findet oft abends statt, Studierende wählen dunkel (79,7 % am Handy).
  - Neutral (`#08090A` bis `#1B1C20`) gibt es nur zum Vergleich in der Vorschau: `?grundton=neutral` setzt `data-scheme="neutral"`. Nach Didis Entscheidung fällt ein Block weg.
- **Hochschule im selben Rollensystem:** Tinte handelt, dunkles Gold zeigt Zeit, kein Blau.
  - *Begründung:* Das Blau `#2F5BD3` kollidierte mit Statistik-Blau in den Fächern; eine Rolle pro Farbe in beiden Designs.
- **Gold heißt Zeit** (Restzeit, Jetzt-Linie) **und der Moment, in dem sich durch eigene Arbeit etwas füllt** (Zugewinn nach der Lernrunde, bestanden, Abschnitt 7). Danach Fachfarbe. Nie Handlung, nie Dauerzustand, nie Schmuck. `--warnung` zeigt auf Gold, weil Warnungen hier Fristen sind.
  - *Begründung (B6):* Gold an Hauptknopf, Fortschritt und Auswahl zugleich machte es bedeutungslos; ein Wert mit einer Bedeutung wird gelernt.
- **Acht feste Fachfarben** `--fach-farn`, `-himbeere`, `-stahl`, `-moos`, `-stein`, `-kobalt`, `-flieder`, `-magenta` in OKLCH (dunkel L 0,70 und 0,78 bis 0,80, hell L 0,50 bis 0,52). Gesperrt: Gold (Farbton 60 bis 100), Koralle (30 bis 45), Türkis (165 bis 190). Vergabe in dieser Reihenfolge (`lib/fach-farben.ts`), Kobalt, Flieder, Magenta zuletzt. Kein freier Farbwähler: In den Fach-Einstellungen stehen nur die acht Töne als Felder zur Wahl (`components/fach-farb-wahl.tsx`, Auswahl als Strich). Ab dem neunten Fach wiederholt sich der Satz. Gespeichert wird der dunkle Hex-Wert; angezeigt über `fachFarbe()` das Token des Designs, alte Farben bekommen den nächsten Ton.
  - *Begründung:* Freie Farben ergaben Lila und Koralle neben Gold und unlesbare Töne im hellen Design. Kobalt, Flieder und Magenta liegen nah am verbrauchten KI-Lila (Tailwind-Indigo), darum niedriges Chroma und hinten in der Vergabe.
- **P3:** Fächer und Gold rechnen mit `--p3` (1, auf P3-Bildschirmen 1,15): kräftiger bei gleicher Helligkeit, Kontraste bleiben.
- **Kontrast je Fläche wird getestet** (`lib/design-token.test.ts`): Text 1 und 2, Fächer und Zeit mindestens 4,5:1 auf Rahmen, Fläche, Karte, Hover und Ebene, Fächer auch als Chip auf 12 % Tönung; Text 3 nur auf Rahmen, Fläche, Karte; Eingabefeld-Rand und Fokus 3:1. Auf Ebenen (`role` menu, listbox, dialog, tooltip, `.ebene`) wird Text 3 automatisch Text 2. Text 3 nur für Nebensachen ab 13 px und nie auf getönten Flächen.
  - *Begründung:* WCAG 1.4.3 und 1.4.11; Linears `#62666D` verfehlt 4,5:1, ein „modernes“ Grau ist keine Ausrede. Der Test fand im Entwurf drei zu schwache Werte (Eingabefeld-Rand, Hochschule Text 3, Farn als Chip).
- Umschalten über `data-theme="nacht" | "hochschule" | "system"` auf `<html>` und `.dashboard`. Datenbank: `settings.theme` HELL, DUNKEL, SYSTEM. Sternenhimmel hat leisen, unbewegten Sternenstaub im Grund, Hochschule nicht.

## 3. Schrift, Raster, Formen
- **Eine Familie:** Atkinson Hyperlegible Next für alles (400, 500, 600; kein 700 auf Dunkel), über `next/font` als `--font-body`. Atkinson Hyperlegible Mono (`--font-tickend`) nur für Zahlen, die ticken (Fokus-Timer, Restzeit in der letzten Stunde). Ziffern überall tabellarisch (`tabular-nums` auf `body`, Atkinson Next hat `tnum`).
  - *Begründung:* Für Lesbarkeit gebaut (Braille Institute), auf keiner Anti-Slop-Liste, eindeutige Formen (durchgestrichene Null, I und l unterscheidbar) helfen bei Formeln und Kürzeln. Mono für kleine Labels ist ein Marker (Anthropic, Bündel 5), für tickende Zahlen nicht: dort verhindert gleiche Breite das Zittern. Bricolage war Cookbook-Empfehlung von Anthropic und damit selbst Mittelwert.
- **Skala nach Aufgabe:** `--text-satz` 32 (H1, Satz aus den Daten, 600, −0,02 em, Zeilenhöhe 1,2), `--text-titel` 24 (Jetzt dran, Lernkarte, 600, −0,01 em), `--text-abschnitt` 20 (600, −0,01 em), `--text-liste` 16 (Listentitel, Lesetext, Zeilenhöhe 1,5), `--text-standard` 14 (Knöpfe 500), `--text-meta` 13 (+0,01 em), `--text-klein` 12 (Achsen, +0,01 em). Lesetext in Notizen und PDF 16 px bei 60 bis 75 Zeichen.
  - *Begründung:* Sieben Stufen statt elf; jede hat eine Aufgabe. 16 px Lesetext und die Zeilenlänge folgen der Lesbarkeitsforschung; am Handy verhindern 16 px in Eingaben das Zoomen (Vercel).
- **Zahl im Satz, nie als Plakat:** „Noch 36 Karten fällig“ statt einer 115-px-„36“. Keine Kapitelnummern 01/02. Größte Zahl so groß wie die Überschrift, in der sie steht.
  - *Begründung (B1, B2):* Riesenzahlen und Mono-Kapitelnummern waren die stärksten Merkmale der Messung vom 4.12.
- **Meta-Zeile unter dem Titel** statt Label darüber (kein Eyebrow-Muster); höchstens eine Meta-Angabe je Zeile im Hub.
- **Raster 4 px:** 8 in Gruppen, 16 bis 24 zwischen Zeilenblöcken, 36 bis 64 zwischen Abschnitten (`--space-*`).
- **Struktur spüren, nicht sehen:** Getrennt wird über Abstand und Flächenstufen. Eine Linie nur, wo eine Achse gebraucht wird (Zeitachse, Tagesplan mit vollen Stunden), nie zwischen Listenzeilen oder Abschnitten. Keine Viertelstunden-Striche im Tagesplan (Einrasten auf 15 Minuten beim Ziehen bleibt).
  - *Begründung:* Linear, „Structure should be felt not seen“ (Refresh 2026); Haarlinien in dichten Spalten sind Bündel 3 des Anthropic-Skills. Gemessen als `trenn` in `a16_kilook.py`.
- **Ecken:** 4 px für alles (`--radius-s`, `--radius-m`), Arbeitsfläche 6 (`--radius-flaeche`), Lernkarte 8 (`--radius-karte`), Vorschaubilder 10 (`--radius-l`). Vollrund nur Avatar und Ladekreisel.
  - *Begründung (B4):* Ein Radius für alles ist Bündel 4, Pillen an jedem Knopf die Tailwind-Vorgabe. Die Ausnahmen haben einen Grund: die Arbeitsfläche hält alles, die Lernkarte ist ein Gegenstand.
- **Chips nur funktional:** Filter, erkannte Teile der Eingabe, Fachkürzel, Status mit Wort; 4 px, nie Schmuck, nie KI-Label. Was nicht klickbar ist, hat keinen Rahmen. Kürzel-Chip (600, 12 px, Fachfarbe auf 12 % Tönung) nur am Anfang einer Listenzeile, sonst das Fach als 8-px-Quadrat.
  - *Begründung:* Die Pille ist kein Marker an sich, die Schmuck- und Sparkle-Pille ist es (Recherche 5.12.).
- **Knöpfe:** Hauptknopf hell (dunkel) bzw. Tinte (hell), einer pro Ansicht, mit dunklerer Unterkante. Nebenknöpfe getönt ohne Rand. Alle acht Zustände (normal, hover, fokus, aktiv, deaktiviert, laden, fehler, erfolg).
  - *Begründung:* Handeln ist hell, damit Gold frei für Zeit bleibt (Didi 2B, 6.12.).
- **Auswahl immer als Strich:** Reiter unten 2 px, gewählter Tag oben 2 px, Seitenleiste am Rand, Handy-Leiste über dem Symbol. Fortschritt 3 px mit geraden Enden.
  - *Begründung (B4):* Gefüllte Pillen als Auswahl sind dasselbe Muster wie Pillen-Knöpfe.
- **Kein Glas, kein Leuchten, keine Unschärfe, keine Körnung, keine Verläufe.** Kantenlicht nur am Hauptknopf und an schwebenden Ebenen.
  - *Begründung (B5, B7):* Lichtschein und Milchglas gehören zum KI-Look; Körnung und Glas sind Trends mit Ablaufdatum, NN/g nennt Liquid Glass unruhig.
- **Symbole:** eigener Satz in `lib/icons.ts`, 24er Raster, Strich 1,5, `stroke-linecap: butt`, Ecken spitz; Bereichssymbole tragen ein gefülltes 3-px-Quadrat. Aktionssymbole ohne Quadrat.
  - *Begründung (B3):* Strich 1,7 mit runden Enden ist die Lucide-Bauweise.

## 4. Gerüst (B3)
- **Symbolleiste** 64 px links mit 15 Bereichen in drei Gruppen:
  - Täglich: Hub, Work Station, Karteikarten, Notizen
  - Studium: PDF Reader, Lernraum, Dateiablage, Literatur, Transkription, Chat
  - Werkzeuge: Textverarbeitung, Tabellen, Präsentationen, MindMap, Whiteboard
  - Darunter: UniVerse Studio, Einstellungen, Avatar mit Profil-Menü.
  - **Register und Spur (Aufgabe 16b):** Schmal ist die Leiste 84 px breit. Jeder Bereich ist ein Register mit Symbol und Kurzname (11 px) darunter, leise getönt mit 4-px-Ecken. Das gewählte Register hat die Farbe der Arbeitsfläche und reicht bis an ihren Rand, so geht es nahtlos in sie über; ein 2-px-Strich am linken Rand gleitet zum gewählten Register. Unter jedem Symbol liegt die **Spur**, eine 2-px-Linie, deren Länge zeigt, wie viel dort ansteht (Hub: Fristen der nächsten 7 Tage, Karteikarten: fällige Karten, Work Station: gelaufene Zeit des Fokus-Timers, Chat: ungelesene Nachrichten). Sie ersetzt Zahlen-Badges und Punkte. Studio und Einstellungen stehen ohne Wort.
    - *Begründung (B3, B4):* Symbol in einer gefüllten Pille mit Goldfarbe als Auswahl ist das Muster generierter Apps; Register und Spur stammen aus dem Ordner auf dem Schreibtisch und sagen nebenbei, wo etwas wartet.
  - Ausgeklappt ist sie 216 px breit und zeigt die vollen Namen neben den Symbolen, das gewählte Register reicht ebenso bis an die Arbeitsfläche. Standard „Automatisch“: ab 1440 px ausgeklappt, darunter schmal und beim Drüberfahren ausgeklappt (legt sich über den Inhalt). In der Personalisierung auch „Beim Drüberfahren“, „Ausgeklappt“, „Eingeklappt“. **Die Breite wird nicht animiert**, der Wechsel gilt sofort (Abschnitt 7).
- **Kontextspalte** 272 px je Bereich (Navigation innerhalb des Bereichs, zum Beispiel Notizenliste, Fächer im Lernraum). **Ausnahme Zentraler Hub:** dessen Unterseiten stehen als Segment oben in der Arbeitsfläche, nicht in einer Spalte (Abschnitt 5).
- **Kopfleiste** in der Arbeitsfläche: Pfad, Fokus-Timer, Sync-Status (Synchron, Wird abgeglichen, Offline), Benachrichtigungen, Uhrzeit. **Kein Design-Schalter** (Standard aus, in der Personalisierung einschaltbar).
- **UniVerse Studio** (⌘J): rechts angedockt, wenn Studio und Arbeitsfläche nebeneinander passen. Die Breite lässt sich am linken Griff per Maus, Touch oder Pfeiltasten ändern. Das Menü bietet „Schmal“, „Standard“ und „Breit“. Die gewählte Breite bleibt im Browser gespeichert. Der Vollbildknopf füllt die App mit demselben Chat. Esc oder „Zurück zur Seitenleiste“ stellt die vorherige Breite wieder her. Auf kleinen Bildschirmen öffnet Studio direkt im Vollbild. „Sieht gerade …“, markierter Text, Neuer Chat und Privater Chat sind in beiden Ansichten erreichbar.
- **Befehlspalette** Strg/⌘+O (einziges Kürzel), **Schnell erfassen** mit Q.
- **Geteilte Ansicht:** Bereich aus der Symbolleiste an den rechten oder unteren Rand ziehen, oder ohne Ziehen über die Palette „… daneben öffnen“. Kopf der zweiten Ansicht: Bereich wählen, drehen, als Hauptansicht öffnen, schließen. Trenner per Maus, Pfeiltasten, Doppelklick 50/50.
- **Handy (bis 760 px, ab 761 px gilt die Symbolleiste):** Tab-Leiste unten mit sechs Plätzen: die ersten vier sichtbaren Bereiche der Symbolleiste (Standard: Hub, Work Station, Karteikarten, Notizen), an dritter Stelle das Plus „Erfassen“ (öffnet Schnell erfassen, gefüllt in Textfarbe mit 4-px-Ecken), rechts „Alles“ (vier Kacheln; Blatt mit allen Bereichen und Suche). Aktiv zeigt ein 2-px-Strich über dem Symbol, die Leiste ist deckend ohne Unschärfe (Befund B7, theosis-Ähnlichkeit). Kontextspalte als aufklappbare Leiste oben, Studio und Avatar in der Kopfleiste.

## 5. Zentraler Hub
- Unterseiten als Segment oben in der Arbeitsfläche („Notch“): Übersicht, Termine, Aufgaben, Noten, Fortschritt, Fächer. Ein gesetzter Fach-Filter bleibt beim Wechsel erhalten; Termine, Aufgaben und Noten haben einen Fach-Filter. Das Segment ist getönt und ohne Rand (Abschnitt 3); am Handy scrollt es waagerecht.
- **Übersicht als Schreibtisch (Aufgabe 16c, ersetzt die Bühne mit Kapiteln und das Baustein-Raster):** links die Arbeit, rechts hinter einer Linie „Dein Tag“; unter 980 px Hubbreite eine Spalte (Container, nicht Fenster). Ein Fach ist der rote Faden durch alle Teile. Regeln in `lib/hub-tisch.ts`, ohne KI.
  - **Kopf:** eigenes Bild randlos oben, blendet in den Grund aus; darauf die Überschrift als Satz aus den Daten („Noch eine Abgabe heute, dann ist Wochenende.“), darunter Datum mit KW.
  - **Jetzt dran** (fest): nächste Frist, wenn sie heute fällig oder überfällig ist; sonst die nächste Prüfung mit fälligen Karten als Vorschlag („Runde starten, etwa 14 Minuten“); sonst die nächste Frist. Titel 30 px, Meta-Zeile mit Fachquadrat, Goldlinie 3 px, ein Hauptknopf, ein getönter Nebenknopf.
  - Darunter **Dazu offen** (Dateien desselben Fachs, sonst „Zuletzt offen“) oder am vollen Tag **Danach heute, nach Frist sortiert**.
  - **Prüfungen bis <Monat>:** Zeitleiste mit Fachquadraten, je Fach die nächste Prüfung (höchstens drei), Bereitschaft in zehn Feldern aus dem Anteil der Karten, die sitzen, Link zu den fälligen Karten; der Vorschlag zur Klausurphase steht hier.
  - **Dein Tag:** Wochenleiste (gewählter Tag mit Strich oben), Tagesplan 8 bis 20 Uhr, Blöcke in Fachfarbe 14 %, Fristen mit Rand, Vergangenes durchgestrichen, Überschneidungen nebeneinander, längste freie Lücke ab jetzt gestrichelt mit Vorschlag, Jetzt-Linie in Gold ohne Animation, Mensa heute (sobald eine Mensa gewählt ist), Wochenrückblick als Satz.
  - *Begründung (B1, B2):* Riesenzahl und Kapitel 01/02 waren Plakat; ein Schreibtisch zeigt, was jetzt zu tun ist und wann Zeit dafür ist.
- **Anpassen im Hub** (Abschnitte zeigen, ausblenden, verschieben; Bild und Schleier) kommt mit Aufgabe 16d; bis dahin gelten die Einstellungen der Personalisierung.

## 6. Personalisierung (Einstellungen › Personalisierung, eigene Seite)
- Design: Sternenhimmel, Hochschule, Wie das System (mit echter Vorschau). Design-Schalter in der Kopfleiste optional.
- Zentraler Hub: kein eigener Abschnitt mehr; die Klausurphase wird im Hub vorgeschlagen und dort gestartet oder abgelehnt, Anpassen folgt direkt im Hub (Aufgabe 16d).
- Symbolleiste: Reihenfolge innerhalb der Gruppen (ziehen oder Pfeile), Bereiche ausblenden (Hub immer sichtbar, Ausgeblendete bleiben über die Suche erreichbar).
- Darstellung, nur persönlich: Schriftgröße (Normal, Groß), Seitenleiste (Automatisch, Beim Drüberfahren, Ausgeklappt, Eingeklappt), Dichte (Normal, Kompakt), Bewegung (Wie das System, Reduziert).
- Später mit dem Baukasten: eigene Farben, Hintergrund, Sticker, Teilen. Designs werden als Daten (JSON-Rezept) gespeichert, nie als CSS.
- Weitere Einstellungen: Profil, Konto, Datenschutz und KI, Studio und Gedächtnis (Persönlichkeit Lernbuddy, Coach, Sachlich; „Was Studio über dich weiß“ mit Vergessen).

## 7. Bewegung
- **Dauer nach Anlass** (Token in `globals.css`): Hover 100 ms nur Farbe und nur mit Maus (`(hover: hover) and (pointer: fine)`); Knopfdruck 120 ms mit `scale(0.97)` (`--druck`); Tooltip 400 ms warten, 150 ms ein, folgende sofort; Popover, Menü, Mensa 160 ms aus dem Auslöser mit `scale(0.96)`; Palette 180 ms, per Kürzel ohne Animation; Eingeplant und Umordnen 240 ms; erledigte Zeile gleitet 200 ms aus (8 px und Deckkraft), danach rückt die Liste ohne Animation nach; Karte umdrehen 240 ms; Schublade am Handy 340 ms.
- **Kurven:** `--kurve-aus` `cubic-bezier(0.23,1,0.32,1)` für fast alles, `--kurve-inaus` `cubic-bezier(0.77,0,0.175,1)` für das Umdrehen, `--kurve-schublade` `cubic-bezier(0.32,0.72,0,1)`. Nie Ease-in (`--ease-in` zeigt auf die Aus-Kurve). Feder (Bounce 0,15) nur beim Ziehen.
  - *Begründung:* Emil Kowalski: UI-Animation unter 300 ms, Ease-in wirkt träge, weil die Bewegung am Anfang langsam ist, wo das Auge hinsieht. Bewegung hat immer eine Herkunft (Popover aus dem Auslöser, Eingeplantes aus der Liste).
- Nur `transform` und `opacity`, nie `transition: all`, nie Breite oder Höhe. **Keine Einblendung beim Laden je Abschnitt**, keine Animation auf Aktionen, die man 100-mal am Tag macht.
  - *Begründung:* Fade-and-slide-up auf jedem Abschnitt ist ein Marker (Anthropic); häufige Effekte nutzen sich ab (Kao, CHI 2024: umgekehrte U-Kurve).
- **Zwei wiederkehrende Bewegungen** (1.12., Aufgabe 14):
  - **„Gold füllt sich“** für den Moment, in dem eigene Arbeit etwas füllt: `GoldLinie` und `GoldRing` (`components/bewegung/gold-fuellung.tsx`), 640 ms, Farbe `--zeit`, danach Übergang in die Fachfarbe. Der Ring füllt sich über `stroke-dashoffset` (einzige Ausnahme von transform und opacity).
  - **„Es fliegt an seinen Platz“** für Ablegen und Erledigen: `ablegen(quelle, ziel)` (`lib/bewegung/ablegen.ts`), 480 ms, das Ziel nickt kurz (`.angekommen`).
- **Freude-Momente** am Ende von Arbeit, immer gleich, nie zufällig; Ton ab Werk aus, Haptik nur wo der Browser sie kann (Android); kein Moment in Karte, PDF oder Notiz: Aufgabe erledigt, Karte sitzt, Lernrunde beendet, Abgabe raus, freier Abend (höchstens täglich), Prüfung bestanden. Abläufe in `claude/universe-design-grundlagen.md` §8.
  - *Begründung:* Peak-End (Kahneman 1993): das Ende prägt die Erinnerung. Eindeutige Rückmeldung wirkt, Zufallsvariation nicht (CHI 2024). Keine Serien, Punkte, Konfetti: Serien binden über Verlustangst (Duolingo selbst), Gamification wirkt instabil auf Motivation (Sailer und Homner 2020).
- **Ruhig bleibt:** Die Jetzt-Linie springt im Minutentakt; höchstens ein tickender Wert pro Ansicht; Restzeit in Std. und Min., Sekunden erst in der letzten Stunde.
  - *Begründung:* Sekunden erzeugten in der Durchsicht als Studentin Druck; der Hub informiert, er schüchtert nicht ein.
- **Reiterwechsel im Hub, Wechsel zwischen Bereichen, Laden:** wie bisher (320 ms mit Richtung; View Transitions; genau eine Ladeanzeige, erst nach 150 bis 300 ms, dann mindestens 300 bis 500 ms).
- **Reduzierte Bewegung** (System oder Einstellung): nur Deckkraft 120 ms, die Uhr minütlich, nichts fliegt; der neue Zustand bleibt sichtbar.

## 8. Zustände
- Jeder Bereich, der Daten lädt, hat vier Zustände: Laden, Leer, Fehler, Voll.
- Leer: was hierher gehört und genau eine Aktion, die es füllt.
- Fehler: was kaputt ist, was nicht betroffen ist, und eine Aktion („Erneut versuchen“ zeigt den Ladezustand im Knopf). Wo möglich nur die Region, der Rest bleibt benutzbar.
- Offline: Kopfleiste „Offline“, KI-Bereiche (Studio, Transkription, Chat) sagen, was später passiert.
- Automatisch abmelden nach 5 Minuten: 30 Sekunden vorher Hinweis mit „Angemeldet bleiben“.

### Rückfragen, Eingaben, Meldungen
- **Nie Browser-Dialoge** (`alert`, `confirm`, `prompt`). Dafür gibt es `rueckfrage()`, `eingabe()` und `meldung()` (`src/components/rueckfrage.tsx`, `meldung.tsx`), beide einmal im Gerüst eingebunden.
- **Rückfrage** vor allem, was sich nicht in einem Schritt zurücknehmen lässt: Löschen, Trennen, Blockieren, Verlassen. Der Titel ist die Frage („Deadline löschen?“), der Text nennt Namen und Folge, der Knopf nennt die Handlung („Löschen“, nie „Ja“ oder „OK“). Zerstörende Handlungen in der Fehlerfarbe getönt. Der Fokus startet auf „Abbrechen“, Escape und Klick daneben brechen ab, danach steht der Fokus wieder dort, wo er vorher war.
- **Papierkorb:** Was in den Papierkorb der Dateiablage geht, heißt im Menü „In den Papierkorb“ und fragt „In den Papierkorb legen?“ mit dem Hinweis, dass man es dort wiederherstellen kann (`inDenPapierkorb()`). „Löschen“ steht nur da, wo etwas endgültig weg ist. Kleine Unterpunkte und Unteraufgaben löschen ohne Rückfrage.
- **Eingabe:** ein Feld im selben Dialog. Fokus im Feld, der Text ist markiert, Enter bestätigt, ein leeres Feld ist gesperrt, außer leer hat eine Bedeutung (dann sagt der Text, welche).
- **Meldung:** unten in der Mitte, am Handy über der Tab-Leiste. Nur für Fehler, für Regeln („Der Startknoten kann nicht gelöscht werden.“) und für Ergebnisse, die man sonst nicht sieht („Kopiert“); nie für sichtbare Erfolge. Fehler mit Warnsymbol, 10 Sekunden; Hinweise 4 Sekunden. Bei Maus oder Fokus darauf und während „Erneut versuchen“ läuft, wartet sie; das Kreuz schließt. Lässt sich der fehlgeschlagene Schritt wiederholen, trägt der Fehler „Erneut versuchen“, der Knopf zeigt das Laden. Hat eine Region eine eigene Fehlerzeile, gehört der Fehler dorthin statt in die Meldung.

## 9. Verboten, außer begründet (Hallmark)
Jede Zeile nennt den Befund, aus dem sie kommt.
- Lila-Blau-Verläufe, Verlaufstext, Orbs, Körnung, Glas, Unschärfe hinter Leisten, Lichtschein (`box-shadow` ohne Versatz mit Unschärfe). *Erste Welle der KI-Marker; B5, B7.*
- Pillen außer Avatar und Ladekreisel, Schmuck-Chips, KI-Labels. *B4.*
- Riesenzahlen als Schmuck, Kapitelnummern 01/02. *B1, B2.*
- Eyebrows, Labels in Großbuchstaben oder Mono, Mittelpunkt-Ketten, „→“ an Links und Knöpfen, ein hervorgehobenes Wort in Überschriften. *Bündel 5 des Anthropic-Skills (lint-bar).*
- Mono außer für tickende Zahlen. *Bündel 5.*
- Trennlinien zwischen Listenzeilen oder Abschnitten. *Struktur spüren, nicht sehen (Linear 2026); Bündel 3.*
- Ein Radius und `rgba(0,0,0,.1)`-Schatten für alles, drei gleiche Karten, Bento für ungleich Wichtiges, Karte in Karte. *Bündel 4.*
- Symbole mit runden Strichenden, Lucide, Funkeln für KI, Emojis als Icons. *B3.*
- Gold für Handlung, Auswahl oder als Dauerzustand. *B6.*
- Statuszeile, Tastenkappen-Grafiken außerhalb von Palette, Tooltip und Lernrunde. *Kulisse statt Verhalten (Recherche 6.12.).*
- Punkte als Deko, einseitige Farbkante an Karten, Icon im Kästchen als Reflex, Erfolgs-Toasts bei sichtbaren Aktionen, Bedienung nur bei Hover, Fokusrahmen unter 2 px, Farben oder Schriften außerhalb der Token.

**Fächer** erscheinen als Quadrat 8 px mit 2 px Ecken (`--fach-quadrat`, `--fach-quadrat-ecke`) vor dem normal geschriebenen Fachnamen, als Kürzel-Chip nur am Zeilenanfang. *Begründung (16a):* Der runde Farbpunkt ist das gängige Muster generierter Listen; das Quadrat passt zum Quadrat in den Symbolen und macht ein Fach durch alle Teile erkennbar.

**Messen:** `a16_kilook.py` (Branch `werkzeuge/pruefung`) zählt je Seite Pillen, Lichtschein, Mono (tickende Zahlen ausgenommen), Riesenzahlen, Unschärfe, Großbuchstaben, runde Symbolenden, Trennlinien zwischen Listenzeilen (`trenn`) und Text 3 auf Ebenen (`text3ebene`). Ziel überall 0; `trenn` stand nach dem Token-PR bei 83 und wird im Hub-PR und im 16e-Rest abgebaut.
