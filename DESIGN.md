# DESIGN.md – UniVerse

Verbindliche Gestaltungsregeln für UniVerse (Repo: UniWars). Stand 5.12.2026 (Aufgabe 16 „Neudesign ohne KI-Look“), entschieden von Didi Romrod.
Diese Datei ist die Quelle für Menschen und für KI-Werkzeuge: Wer UI baut, hält sich an diese Datei und bringt keinen eigenen Geschmack ein.

**Referenz zum Anklicken:** `docs/design/b3-dummy/index.html` (im Browser öffnen, unten links „Testwerkzeuge“ für Ladezeit, Leer, Fehler, Offline und Abmelden).
**Umsetzungsplan:** `docs/design/umsetzung.md`.

## 1. Grundsätze
- Moderner, besser und einfacher als die Konkurrenz, bei mehr Funktionen.
- Eigenständig, nicht nach Vorlage oder „KI-Look“. Bewährte Muster anerkannter Apps (Linear, Raycast, Notion, iOS) statt Experimente.
- **Schreibtisch statt Plakat** (Aufgabe 16): Zahlen stehen im Satz, nie als Schmuck; Auswahl zeigt ein Strich; gefüllt ist nur der Hauptknopf.
- **Begründung als Pflicht:** Jede Änderung an dieser Datei nennt den Befund, den sie behebt. Die Befunde vom 4.12.2026 (Messung auf 9 Seiten der Live-App) sind unten mit B1 bis B7 zitiert:
  B1 Riesenzahlen als Schmuck, B2 Kapitelleiste mit 01/02, B3 Symbole in Lucide-Bauweise, B4 Pillen überall, B5 Lichtschein, B6 Fast-Schwarz mit warmem Gold, B7 Milchglas-Leiste, Mono nur für Zahlen, lockere Leerzustände.
- Normale Groß- und Kleinschreibung überall, auch in der Wortmarke „UniVerse“ („Uni“ in Akzentfarbe).
- Texte ohne Gedankenstriche, Mittelpunkt-Ketten und Emojis, auch außerhalb der App (Google-Kalender-Einträge: „Prüfung: …“, „Abgabe: …“). Einzige Ausnahme ist der Browser-Tab-Titel „Bereich · UniVerse“: ein einzelner Trenner, keine Kette.
- Jede Prüfung mit Hallmark (`sloplint --scope app`): 0 FAIL, 0 WARN.

## 2. Designs (Themes)
Zwei Basis-Designs, beide ohne Fotos. Farben nur über semantische Token, nie feste Werte in Komponenten.

| Token | Sternenhimmel (dunkel) | Hochschule (hell) |
|---|---|---|
| `--grund` | #0F1422 (Nachtblau) | #FFFFFF |
| `--flaeche` / `-2` / `-3` | #141A2A / #19202F / #1F2738 | #FFFFFF / #F4F5F7 / #ECEEF1 |
| `--text` / `-2` / `-3` | #ECEDEF / #B7BCC6 / #9097A3 | #14171F / #454B56 / #5F6672 |
| `--linie` / `-2` | rgba(255,255,255,.075) / .13 | rgba(20,23,31,.10) / .16 |
| `--akzent` / `--akzent-text` | #E9C46A / #E9C46A | #2F5BD3 / #2A52C0 (Text auf Tönung braucht 4,5:1) |
| `--auf-akzent` | #17130a | #ffffff |
| `--auf-fehler` / `--auf-warnung` (Text auf Fehler- und Warnflächen) | #17110a / #17110a | #ffffff / #ffffff |
| `--ok` / `--color-error` | #5fd39a / #e5484d | #1d8a57 / #c62a2f |
| `--warnung` | #E9C46A | #946318 |
| Fachfarben `--f1`…`--f4` | #6FB7A8 #D99A7A #8FA5E6 #A99CC4 | #2E8C7A #B8613E #5470C9 #6b4f9a |

- Umschalten über `data-theme="nacht" | "hochschule"` (heute auf `.dashboard`, später auf `<html>`). Datenbank: `settings.theme` HELL = Hochschule, DUNKEL = Sternenhimmel, dazu SYSTEM (Migration `20261116222117_design_b3_einstellungen`).
- Sternenhimmel hat leisen, unbewegten Sternenstaub im Grund, Hochschule nicht.
- **Gold (hell Blau) nur für drei Dinge:** Hauptknopf, Fortschritt, die Jetzt-Linie. Auswahl zeigt die Textfarbe als Strich (Abschnitt 3), nicht den Akzent.
- *Begründung (B6, 16a):* Fast-Schwarz mit warmem Gold ist das Erkennungszeichen vieler generierter Apps (theosis-app.com sieht fast gleich aus). Nachtblau bleibt dunkel genug für den Sternenhimmel, ist aber eine eigene Farbe; Gold wird selten und darum bedeutsam. Hell wird der Grund weiß und der Akzent ein klareres Blau, damit beide Designs gleich ruhig wirken.
- Fachfarben bleiben frei wählbar; die vier Werte oben sind nur die Vorgabe für neue Fächer.

## 3. Schrift, Raster, Formen
- **Bricolage Grotesque** für alles (Überschriften 650, Text 400–550), **auch für Zahlen**, immer mit `font-variant-numeric: tabular-nums` (steht auf `body`). Nicht Inter, keine Mono-Schrift.
  - *Begründung (B7, 16a):* „Mono nur für Zahlen“ ist ein KI-Stempel (Zahlen sehen nach Terminal aus) und lädt eine zweite Schrift. `tabular-nums` hält Zeiten und Zähler ruhig, ohne fremde Schrift. `--font-mono` zeigt bis 16e auf Bricolage und wird dann entfernt.
- **Zahl im Satz, nie als Plakat:** „Noch 36 Karten fällig“ statt einer 115-px-„36“. Keine Kapitelnummern 01/02. Größte Zahl so groß wie die Überschrift, in der sie steht.
  - *Begründung (B1, B2):* Riesenzahlen (Hub „4“ 172 px, „0“ 115 px) und Mono-Kapitelnummern waren die stärksten Merkmale der Messung.
- Größen: 12 / 13 / 14 (Text) / 16 (Listentitel) / 18 / 20 (Abschnittstitel) / 28 / 30 (Titel „Jetzt dran“) / 34 (Bereichstitel) / 40 px. Abstände nur auf dem 4-px-Raster (`--space-half` 2 px bis `--space-32` 128 px).
- **Meta-Zeile unter dem Titel** statt Label darüber (kein Eyebrow-Muster): „Bodenkunde, Abgabe heute 18 Uhr“ steht klein unter dem Titel.
- **Ecken 4 px** für alles (`--radius-s`, `--radius-m`), **10 px nur für Vorschaubilder** (`--radius-l`). Keine Pillen: 999 px nur am Avatar (der ist rund, 50 %). `--radius-pill` zeigt bis 16e auf 4 px und wird dann entfernt.
  - *Begründung (B4, 16a):* Pillen an jedem Knopf (Karteikarten 15 von 26) und die Rundungen 6/8/12/999 sind die Tailwind-Vorgabe. Eine einzige kleine Ecke wirkt gebaut statt generiert.
- **Knöpfe getönt, ohne Rand:** Gefüllt ist nur der Hauptknopf (Akzent, einer pro Bildschirm). Nebenknopf 14 % Akzent-Tönung ohne Rand, kleine Knöpfe 7 % Text-Tönung. Alle acht Zustände (normal, hover, fokus, aktiv, deaktiviert, laden, fehler, erfolg).
- **Auswahl immer als Strich:** Reiter unten 2 px, gewählter Tag oben 2 px, Seitenleiste am Rand, Handy-Leiste über dem Symbol. Suche ist eine Linie, kein Kasten. Fortschritt 3 px hoch mit geraden Enden.
  - *Begründung (B4):* Gefüllte Pillen als Auswahl sind dasselbe Muster wie die Pillen-Knöpfe; ein Strich ist leiser und eindeutig.
- **Flächen:** Eine eingelassene Arbeitsfläche (Ring plus weicher Schatten) auf dem Grund; innen Trennlinien statt umrandeter Kästen. Kein Glas, kein Leuchten, keine Unschärfe hinter Leisten.
  - *Begründung (B5, B7):* Lichtschein (`box-shadow 0 0 …`) und Milchglas (`backdrop-filter: blur`) gehören zum KI-Look. Ringe (`0 0 0 1px`) sind Linien und bleiben erlaubt.
- **Symbole:** eigener Satz in `lib/icons.ts`, 24er Raster, Strich 1,5, `stroke-linecap: butt`, Ecken spitz. Jedes Bereichssymbol trägt ein kleines gefülltes Quadrat (3 px) in Strichfarbe, daran erkennt man den Satz auch klein. „Alles“ sind vier Kacheln, keine drei Striche. Aktionssymbole (Plus, Kreuz, Pfeile) ohne Quadrat, damit sie eindeutig bleiben.
  - *Begründung (B3):* Strich 1,7 mit runden Enden ist die Lucide-Bauweise, die fast jede generierte App nutzt. Umsetzung in 16b.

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
- Token: 120 ms (Mikro), 200 ms (kurz), 320 ms, 640 ms nur für die Lichtspur. Ein: `cubic-bezier(.22,.9,.24,1)`, aus: `cubic-bezier(.4,0,.9,.5)`.
- Nur `transform` und `opacity`, nie `transition: all`, nie Breite oder Höhe animieren.
- **Zwei wiederkehrende Bewegungen statt einer eigenen pro Bereich** (1.12., Aufgabe 14). Rückmeldung nur über Bewegung und Licht, kein Ton, keine Vibration.
  - **„Gold füllt sich“** steht für Fortschritt: `GoldLinie` und `GoldRing` (`components/bewegung/gold-fuellung.tsx`), 640 ms mit der Ein-Kurve. Die Linie wächst über `scaleX`, der Ring über `stroke-dashoffset` (einzige Ausnahme von transform und opacity, weil ein Ring sonst nicht füllbar ist).
  - **„Es fliegt an seinen Platz“** steht für Ablegen und Erledigen: `ablegen(quelle, ziel)` (`lib/bewegung/ablegen.ts`), 480 ms (320 ms plus 160 ms), Ein-Kurve; das Ziel nickt kurz (`.angekommen`).
  - Bei reduzierter Bewegung springt der Wert und es fliegt nichts; der neue Zustand bleibt sichtbar.
  - **Anlässe im neuen Hub (Aufgabe 16, keine dritte Bewegung):** Gold füllt sich an „Jetzt dran“ beim Öffnen und nach einem fertigen Abschnitt, und an den zehn Prüfungsfeldern nacheinander nach einer Lernrunde. Es fliegt an seinen Platz beim Abhaken (nach „Heute geschafft“) und beim Legen einer Aufgabe in eine freie Lücke des Tagesplans.
  - **Ruhig bleibt:** die Jetzt-Linie springt im Minutentakt ohne Animation; das eigene Bild im Kopf steht still.
  - *Begründung:* Die zwei Bewegungen tragen schon jetzt Fortschritt und Ablegen; neue Teile des Hubs nutzen sie, statt eigene Effekte zu bekommen (Entscheidung 4./5.12.).
- **Reiterwechsel im Hub:** 320 ms mit Richtung nach der Reihenfolge der Reiter; der Strich gleitet zum neuen Reiter, der Inhalt weicht 32 px und der neue kommt aus der Richtung. Wischen am Handy und auf dem Trackpad folgt dem Finger und rastet ein. Beim Scrollen faltet sich der Kopf zur 52-px-Leiste (der Satz wird Titel, die Reiter kleben), sonst keine Scroll-Effekte. Reduzierte Bewegung: sofort umschalten. Umsetzung in 16d.
- **Wechsel zwischen Bereichen:** View Transitions, „mit Richtung“: altes Bild 100 ms aus, neues 200 ms ein, 60 ms später, 12 px aus der Klickrichtung. Symbolleiste und Kopfleiste stehen still.
- **Laden: genau eine Anzeige pro Ladevorgang.** Zeigt der Bereich ein Skelett (`loading.tsx`), bleiben Lichtspur und gedämpfte Fläche weg; hat ein Bereich kein Skelett, bleibt die alte Ansicht stehen und die Lichtspur läuft unter der Kopfleiste. Beides erscheint **erst nach 300 ms**, damit schnelle Wechsel nicht flackern. Das Skelett soll die Form des Bereichs haben; der gemeinsame Platzhalter ist nur die Zwischenlösung bis Schritt 6. Speichern = Lichtspur wird Haken.
- Reduzierte Bewegung (System oder Einstellung): nur Überblenden in 120 ms. **Die Einstellung stoppt Übergänge und Animationen**; Ladeanzeigen bleiben sichtbar, stehen aber still.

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
Lila-Blau-Verläufe, Glas, Unschärfe hinter Leisten, Lichtschein (`box-shadow` ohne Versatz mit Unschärfe), Pillen außer am Avatar, Riesenzahlen als Schmuck, Kapitelnummern 01/02, Symbole mit runden Strichenden, Eyebrows, Labels in Großbuchstaben oder Mono, Punkte als Deko, einseitige Farbkante an Karten, Karte in Karte, Icon im Kästchen als Reflex, drei gleiche Karten unter einem Hero, Emojis als Icons, Erfolgs-Toasts bei sichtbaren Aktionen, Bedienung nur bei Hover, Fokusrahmen unter 2 px, Farben oder Schriften außerhalb der Token.

**Fächer** erscheinen als Quadrat 8 px mit 2 px Ecken (`--fach-quadrat`, `--fach-quadrat-ecke`) vor dem normal geschriebenen Fachnamen, nicht als runder Punkt und nicht in Großbuchstaben. *Begründung (16a):* Der runde Farbpunkt ist das gängige Muster generierter Listen und zählte als „Punkt als Deko“; das Quadrat passt zum Quadrat in den Symbolen und macht ein Fach durch alle Teile erkennbar (roter Faden im Hub).

**Messen:** `a16_kilook.py` (Branch `werkzeuge/pruefung`) zählt je Seite Pillen, Lichtschein, Mono, Riesenzahlen, Unschärfe, Großbuchstaben und runde Symbolenden. Ziel nach Aufgabe 16e: überall 0.
