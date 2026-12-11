/**
 * Wiederkehrende Aufgaben (Paket 4): Ist eine erledigt, wird die nächste angelegt.
 * Format von wiederhol_regel: "jede:<anzahl>:<tag|woche|monat>", z. B. "jede:1:woche".
 * Das alte Format "woechentlich_bis_<Datum>" (alle Termine schon beim Anlegen erzeugt) bleibt lesbar,
 * legt aber nichts nach. Reine Funktionen, getestet in wiederholung.test.ts.
 */
import { berlinDatum, berlinMitternacht, berlinUhrzeit } from "./zeit.ts";

export type Einheit = "tag" | "woche" | "monat";
export type Regel = { anzahl: number; einheit: Einheit };

export const WIEDERHOLUNG_OPTIONEN: { wert: string; name: string }[] = [
  { wert: "", name: "Keine" },
  { wert: "jede:1:tag", name: "Täglich" },
  { wert: "jede:1:woche", name: "Wöchentlich" },
  { wert: "jede:2:woche", name: "Alle 2 Wochen" },
  { wert: "jede:1:monat", name: "Monatlich" },
];

const MUSTER = /^jede:(\d{1,2}):(tag|woche|monat)$/;

/** Neue Regel lesen; null bei leer, altem Format oder Unsinn. */
export function regelLesen(roh: string | null | undefined): Regel | null {
  if (!roh) return null;
  const m = MUSTER.exec(roh);
  if (!m) return null;
  const anzahl = Number(m[1]);
  if (anzahl < 1 || anzahl > 52) return null;
  return { anzahl, einheit: m[2] as Einheit };
}

export function regelSchreiben(r: Regel): string {
  return `jede:${r.anzahl}:${r.einheit}`;
}

/** Ist der Wert als Eingabe erlaubt? Leer (keine Wiederholung) oder neue Regel. */
export function regelGueltig(roh: string | null): boolean {
  return roh === null || roh === "" || regelLesen(roh) !== null;
}

/** Altes Format: Termine wurden schon beim Anlegen erzeugt. */
export function istAlteRegel(roh: string | null | undefined): boolean {
  return Boolean(roh && roh.startsWith("woechentlich_bis_"));
}

export function regelText(roh: string | null | undefined): string | null {
  if (!roh) return null;
  if (istAlteRegel(roh)) {
    const bis = roh.slice("woechentlich_bis_".length);
    const [j, m, t] = bis.split("-");
    return j && m && t ? `wöchentlich bis ${Number(t)}.${Number(m)}.${j}` : "wöchentlich";
  }
  const r = regelLesen(roh);
  if (!r) return null;
  const bekannt = WIEDERHOLUNG_OPTIONEN.find((o) => o.wert === regelSchreiben(r));
  if (bekannt) return bekannt.name.toLowerCase();
  const namen = { tag: "Tage", woche: "Wochen", monat: "Monate" } as const;
  return `alle ${r.anzahl} ${namen[r.einheit]}`;
}

/** Kalendertag "JJJJ-MM-TT" um die Regel verschieben. Monate: gleicher Tag, sonst Monatsende. */
export function tagVerschieben(tag: string, r: Regel): string {
  const [j, m, t] = tag.split("-").map(Number);
  if (r.einheit === "monat") {
    const zielMonat = m - 1 + r.anzahl;
    const letzter = new Date(Date.UTC(j, zielMonat + 1, 0)).getUTCDate();
    const d = new Date(Date.UTC(j, zielMonat, Math.min(t, letzter)));
    return d.toISOString().slice(0, 10);
  }
  const tage = r.einheit === "tag" ? r.anzahl : r.anzahl * 7;
  return new Date(Date.UTC(j, m - 1, t + tage)).toISOString().slice(0, 10);
}

/** Zeitpunkt verschieben: gleicher Kalenderschritt und gleiche Wanduhrzeit in Berlin, auch über die Zeitumstellung. */
export function zeitpunktVerschieben(iso: string, r: Regel): string {
  const d = new Date(iso);
  const [h, min] = berlinUhrzeit(d).split(":").map(Number);
  const rest = d.getTime() % 60_000;
  const wand = (h * 60 + min) * 60_000 + rest;
  const mitternacht = berlinMitternacht(tagVerschieben(berlinDatum(d), r)).getTime();
  // Erst naiv, dann um den Unterschied der Wanduhr korrigieren (Tag mit Zeitumstellung)
  let kandidat = mitternacht + wand;
  const [h2, m2] = berlinUhrzeit(new Date(kandidat)).split(":").map(Number);
  kandidat += wand - ((h2 * 60 + m2) * 60_000 + rest);
  return new Date(kandidat).toISOString();
}

export type Termine = {
  faellig_am: string | null;
  selbst_bis: string | null;
  bearbeitung_von: string | null;
  bearbeitung_bis: string | null;
};

/** Termine der nächsten Wiederholung: alles um denselben Schritt verschoben. */
export function naechsteTermine(t: Termine, r: Regel): Termine {
  return {
    faellig_am: t.faellig_am ? zeitpunktVerschieben(t.faellig_am, r) : null,
    selbst_bis: t.selbst_bis ? zeitpunktVerschieben(t.selbst_bis, r) : null,
    bearbeitung_von: t.bearbeitung_von ? tagVerschieben(t.bearbeitung_von, r) : null,
    bearbeitung_bis: t.bearbeitung_bis ? tagVerschieben(t.bearbeitung_bis, r) : null,
  };
}
