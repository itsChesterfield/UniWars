/**
 * Hub anpassen (Aufgabe 16d auf der Grundlage von Aufgabe 17): Abschnitte zeigen, ausblenden, verschieben.
 * „Jetzt dran“ ist fest. „Danach heute“ und „Dein Tag“ stehen oben in zwei Spalten und lassen sich nur ausblenden;
 * die Abschnitte darunter lassen sich zusätzlich in der Reihenfolge ändern. Gespeichert in `settings.darstellung.hub`.
 */
export const HUB_ABSCHNITTE = [
  { id: "danach", name: "Danach heute", was: "Die nächsten Aufgaben und Fristen von heute", beweglich: false },
  { id: "tag", name: "Dein Tag", was: "Termine ab einer Stunde vor jetzt, freie Zeit, Mensa", beweglich: false },
  { id: "tage", name: "Nächste 10 Tage", was: "Fristen und Prüfungen ab morgen auf einer Achse", beweglich: true },
  { id: "lernstand", name: "Klausuren", was: "Ergebnis nach der Klausur und Vorschlag zur Klausurphase; der Lernstand steht im Fortschritt", beweglich: true },
  { id: "zuletzt", name: "Zuletzt geöffnet", was: "Die letzten drei Dateien", beweglich: true },
] as const;

export type HubAbschnitt = (typeof HUB_ABSCHNITTE)[number]["id"];
export type HubWahl = { reihe: HubAbschnitt[]; aus: HubAbschnitt[] };

const IDS = HUB_ABSCHNITTE.map((a) => a.id) as HubAbschnitt[];
const BEWEGLICH = HUB_ABSCHNITTE.filter((a) => a.beweglich).map((a) => a.id) as HubAbschnitt[];

export const STANDARD_HUB: HubWahl = { reihe: [...BEWEGLICH], aus: [] };

const liste = (x: unknown, erlaubt: HubAbschnitt[]) =>
  Array.isArray(x) ? [...new Set(x.filter((v): v is HubAbschnitt => erlaubt.includes(v as HubAbschnitt)))] : [];

/** Unbekanntes und Doppeltes fällt weg; was in der Reihe fehlt, hängt hinten an */
export function hubLesen(roh: unknown): HubWahl {
  const o = roh && typeof roh === "object" && !Array.isArray(roh) ? (roh as Record<string, unknown>) : {};
  const reihe = liste(o.reihe, BEWEGLICH);
  return { reihe: [...reihe, ...BEWEGLICH.filter((id) => !reihe.includes(id))], aus: liste(o.aus, IDS) };
}

export const hubZeigen = (w: HubWahl, id: HubAbschnitt, an: boolean): HubWahl => ({
  reihe: [...w.reihe],
  aus: an ? w.aus.filter((x) => x !== id) : [...new Set([...w.aus, id])],
});

/** Um eine Stelle nach oben (-1) oder unten (+1); am Rand bleibt alles, wie es ist */
export function hubVerschieben(w: HubWahl, id: HubAbschnitt, richtung: -1 | 1): HubWahl {
  const i = w.reihe.indexOf(id);
  const j = i + richtung;
  if (i < 0 || j < 0 || j >= w.reihe.length) return w;
  const reihe = [...w.reihe];
  [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
  return { reihe, aus: [...w.aus] };
}

export const hubGeaendert = (w: HubWahl) => JSON.stringify(w) !== JSON.stringify(STANDARD_HUB);
