# Plan: Hub und Aufgaben aufräumen

Stand: 12.12.2026. Noch nichts gebaut. Erst bauen, wenn Max den Plan freigibt.

## Ziel

Hub, Aufgabenliste und Erinnerungen zählen überall gleich. Nichts steht doppelt da, und Termine sind keine Aufgaben mehr.

## Entschieden

### 1. Wörter

- Alles, was bisher „Frist“ hieß, heißt jetzt „Aufgabe“ (Mehrzahl „Aufgaben“).
  Betrifft unter anderem den Satz oben im Hub („Eine Aufgabe ist überfällig.“), „Nächste 10 Tage“ („ab morgen: zwei Aufgaben“) und die Etiketten im Hub.

### 2. Termine sauber von Aufgaben trennen

- Termine stehen nicht mehr in der Aufgabenliste: keine Ordner, keine Inbox, kein „Überfällig“, kein Häkchen.
- Termine erscheinen nur noch in „Dein Tag“, „Nächste 10 Tage“ und im Kalender.
- Termine zählen nirgends als Aufgabe: nicht im Satz oben, nicht im Zähler der Seitenleiste, nicht in „Danach“, nicht im Briefing, nicht in der Auswahl der Work-Station.
- Ein vergangener Termin ist vorbei. Keine Nachfrage, ob er erledigt ist.
- Keine Datenbank-Änderung. Die Trennung passiert nur in der App.

### 3. Gruppenarbeit

- Bleibt eine eigene Art mit eigenem Etikett „Gruppenarbeit“.
- Zählt bei der Wichtigkeit wie eine normale Aufgabe (keine Stufe „bald“, kein Standard-Aufwand).
- Steht in der Aufgabenliste im Ordner „Aufgaben“ unter ihrem Fach.
- Bekommt Erinnerungen 14, 7, 3 und 1 Tag vorher, ihre Unteraufgaben auch.
- Abgaben und Prüfungen: weiterhin nur eine Erinnerung für die Abgabe bzw. Prüfung selbst, nicht für ihre Unteraufgaben.

### 4. Überfällig

- Überfälliges steht nicht mehr automatisch ganz oben (keine Stufe 1 nur wegen „zu spät“). Es zählt über seine Punkte, also über Wichtigkeit, Gewichtung und Nähe. Eine wichtige Prüfung bleibt damit vor einer unwichtigen überfälligen Kleinigkeit. „Heute fällig“ bleibt Stufe 1.
- Sobald etwas überfällig ist, fragt ein Fenster nach: noch machen oder archivieren (siehe Punkt 8).
- Ab 2 Tagen zu spät: verschwindet komplett aus dem Hub (Satz oben, „Jetzt dran“, „Danach“, Zähler) und liegt nur noch im Ordner „Überfällig“ der Aufgabenliste.

### 5. Satz oben im Hub

- Zählt alle Aufgaben, die ein Fertig-bis-Datum haben, egal wie sie angelegt wurden (bisher fehlen To-dos aus der schnellen Eingabe auch dann, wenn sie ein Datum haben).
- Aufgaben ohne Datum zählen nicht, weil man nicht weiß, wann sie fertig sein müssen.
- Nennt eine Prüfung schon ab 14 Tagen vorher (bisher erst ab 7), passend zur Stufe „bald“.

### 6. Zeit nur einmal

- Der Satz oben bleibt.
- Die Karte „Jetzt dran“ zeigt die Restzeit („noch 2 Std. 30 Min.“) nur, wenn die Sache heute fällig ist. Sonst nur Fach und Datum.

### 7. „Danach“ statt „Danach heute“ und „Nächste Abgabe“

- „Nächste Abgabe“ bzw. „Nächste Prüfung“ fällt weg.
- „Danach heute“ heißt nur noch „Danach“.
- Zeigt die nächsten 2 bis 3 Aufgaben aus derselben Reihenfolge wie „Jetzt dran“ (Stufe zuerst, dann Punkte), egal an welchem Tag sie fällig sind. Bisher sortiert dieser Teil nur nach Uhrzeit.
- Jede Zeile mit kurzem Grund, zum Beispiel „Abgabe in 4 Tagen“ oder „heute fällig“.
- Keine Termine, nichts, was ab 2 Tagen überfällig ist.

### 8. Fenster bei Überfälligem

Gilt für Aufgaben, Abgaben und Prüfungen. Beim nächsten Öffnen der App nach dem Fertig-bis-Datum erscheint einmal ein Fenster:

> **Mail an Prof schreiben** ist seit gestern fällig.
> [Schon erledigt]  [Mache ich noch, neues Datum]  [Archivieren]

- Schon erledigt: wird abgehakt.
- Mache ich noch: neues Fertig-bis-Datum wählen, danach wieder normal.
- Archivieren: geht nicht mehr. Verschwindet aus allen Listen und Zählern und liegt im Ordner „Erledigt“ mit dem Hinweis „archiviert“.
- Abgaben und Prüfungen: Das bestehende Fenster („Erledigt? Ja / Nein“, bei Nein „Als 5,0 eintragen“ oder „Termin verschieben“) bekommt zusätzlich „Archivieren“.
- Wird das Fenster weggeklickt, ohne zu antworten, landet der Eintrag nach 2 Tagen automatisch im Ordner „Überfällig“.
- Braucht eine kleine Datenbank-Änderung: neues Feld „archiviert“ bei Aufgaben, Abgaben und Prüfungen. Die Live-Version kommt damit klar, weil sie das Feld nicht kennt und nicht benutzt.

## Später

- Google-Kalender (zum Beispiel „Abgabe:“ vor normalen Aufgaben) erst mal nicht anfassen.

## Offen

Nichts. Wartet auf Freigabe von Max.

---

# Prüfung der PRs von Dietrich (#197 bis #200)

Stand: 12.12.2026. Geprüft auf dem zusammengeführten Stand aus aktuellem `main` (mit #196) und allen vier PRs.

## Ergebnis

- Keine Merge-Konflikte, auch nicht mit der neuen Reihenfolge aus #196.
- Typprüfung, Lint (0 Fehler), 660 Tests, `npm run build` und `npx next build --webpack` grün. GitHub-Prüfung und Vercel-Vorschau bei allen vier grün.
- Hub und Aufgabenliste angesehen (1440 und 390 px, hell und dunkel): „Jetzt dran“ und „Warum oben“ funktionieren weiter.
- Merge-Reihenfolge: A (#197) unabhängig, danach B (#198), C (#199), D (#200).
- **Stand 13.12.: alle vier sind in `main` gemergt**, dazu #201 und #202. Dieser Plan baut auf diesem Stand auf.

## Entscheidungen von Max zu Dietrichs offenen Fragen

- **„Klausuren“ im Hub bleibt.** Prüfungen sind ein eigener großer Bereich, der noch ausgearbeitet wird. Dietrichs PR lässt den Abschnitt drin und blendet ihn nur aus, wenn nichts ansteht; da ist nichts zu ändern.
- **Mindmap und Whiteboard:** Fachfarbe nur für Dateien, die einem Fach zugeordnet sind (sie sollen unter Dateien in ihr Fach einsortiert werden können). Ohne Fach bleibt die bisherige Farbliste.
- **Eigenes Datumsfeld:** wird gebaut, weil englische Browser „mm/dd/yyyy“ zeigen.
- **Lernraum, Quelle ohne Datei löst Serverfehler aus:** muss behoben werden, hat aber keine Eile, weil der Lernraum zum Release erst mal gesperrt wird.

## Nachbessern

Stand 13.12.: Punkte 1 bis 4 hat Dietrich vor dem Merge behoben (geprüft in `main`). Punkt 5 erledigt dieser Plan.

1. **Erledigt: Fester Abstand statt Token** (#198, jetzt `var(--space-12)`)
   - Problem: `globals.css`, `.fortschritt-oben`: `gap: var(--space-10) 56px`. 56 px ist kein Token, das verstößt gegen die Designregeln.
   - Lösung: `var(--space-12)` (48 px) oder `var(--space-16)` (64 px). Ein Token mit 56 px gibt es nicht.

2. **Erledigt: „Überfällig“ bei vergangenen Prüfungen** (#200, jetzt „vorbei“)
   - Problem: Die Detailansicht zeigt bei einer vorbeigegangenen Prüfung „3 Tage überfällig“. Eine Prüfung kann man nicht verpassen wie eine Abgabe.
   - Lösung: Bei einer vergangenen Prüfung „vorbei“ zeigen oder die Restzeit weglassen. „Überfällig“ nur bei Aufgaben und Abgaben.

3. **Erledigt: „Termine“ springt am Handy** (#198, Ansicht per CSS nach Breite)
   - Problem: Beim Laden zeigt das Handy kurz die Woche und springt dann auf „Heute“, weil erst der Browser die Bildschirmbreite kennt (`startSchmal` in `segmented-card.tsx`).
   - Lösung: Beide Ansichten ausliefern und per CSS-Media-Query nach Breite die passende zeigen, bis man selbst umschaltet. Dann springt nichts.

4. **Erledigt: Neue Hallmark-Warnung** (#198 bis #200, Balken und Punkte mit eigener Form)
   - Problem: Mit den PRs kommt eine Warnung F7 dazu („gleiche Gestaltung auf 7 Selektoren“). Welches neue Element sie auslöst, ist nicht genau eingegrenzt, vermutlich der Balken im neuen „Lernstand je Prüfung“.
   - Lösung: Hallmark über die geänderten Dateien laufen lassen und dem betroffenen Element eine eigene Form oder Fläche geben. Neuer Code soll ohne Warnung sein.

5. **Offen, Teil dieses Plans: Wort „Frist“ in neuem Text** (#198)
   - Problem: Unter „Leg fest, was als Nächstes kommt.“ steht weiter „Die nächste Frist ist …“.
   - Lösung: Für Dietrich nichts zu tun, erledigt sich mit Punkt 1 dieses Plans (alles heißt „Aufgabe“).

## Neue Aufgaben für Dietrich

- Mindmap und Whiteboard: Fachfarbe nur für Dateien mit Fach (siehe oben).
- Eigenes Datumsfeld überall, wo Termine und Aufgaben angelegt werden: deutsches Format „TT.MM.JJJJ“, unabhängig von der Browsersprache.
- Später: Serverfehler im Lernraum bei einer Quelle ohne Datei beheben.
