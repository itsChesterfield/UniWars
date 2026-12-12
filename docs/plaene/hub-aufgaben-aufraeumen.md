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
- Sobald etwas überfällig ist, fragt ein Fenster nach: noch machen oder archivieren (Details unter „Offen“).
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

## Später

- Google-Kalender (zum Beispiel „Abgabe:“ vor normalen Aufgaben) erst mal nicht anfassen.

## Offen

### Fenster bei überfälligen Aufgaben

Vorschlag: Beim nächsten Öffnen der App nach dem Fertig-bis-Datum erscheint einmal ein Fenster:

> **Mail an Prof schreiben** ist seit gestern fällig.
> [Schon erledigt]  [Mache ich noch, neues Datum]  [Archivieren]

- Schon erledigt: wird abgehakt.
- Mache ich noch: neues Fertig-bis-Datum wählen, die Aufgabe ist danach wieder normal.
- Archivieren: geht nicht mehr, verschwindet aus allen Listen und Zählern, bleibt aber auffindbar.

Fragen dazu:
1. Gilt das Fenster nur für Aufgaben, oder auch für Abgaben und Prüfungen? Für die gibt es schon ein Fenster („Erledigt? Ja / Nein“, bei Nein „Als 5,0 eintragen“ oder „Termin verschieben“). Dort könnte „Archivieren“ dazukommen.
2. Wo landet Archiviertes: im Ordner „Erledigt“ mit Hinweis „archiviert“ oder in einem eigenen Ordner „Archiv“?
3. Wer das Fenster wegklickt, ohne zu antworten: Soll es nach 2 Tagen automatisch in „Überfällig“ landen (wie bisher)?

Hinweis: „Archivieren“ braucht eine kleine Datenbank-Änderung (neues Feld „archiviert“ bei Aufgaben). Die Live-Version kommt damit klar, weil sie das Feld einfach nicht kennt.
