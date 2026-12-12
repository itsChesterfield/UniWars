/**
 * Dringlichkeit einer Aufgabe (Konzept Abschnitt 5). Je höher der Wert, desto weiter oben.
 * Keine individuellen Werte: alle Nutzer rechnen mit demselben festen Tagesmaß.
 * Reine Funktionen, getestet in dringlichkeit.test.ts.
 */
import type { Aufgabe } from "./aufgabe.ts";
import { berlinDatum, berlinMitternacht, berlinTageZwischen } from "./zeit.ts";

/** Tagesmaß K: so viele Stunden pro Tag rechnet die Formel für alle Aufgaben zusammen. */
export const TAGESMASS_STUNDEN = 3;
/** Ohne Zeitschätzung zählt jede offene Unteraufgabe so viele Stunden. */
export const STUNDEN_PRO_UNTERAUFGABE = 0.5;
/** Nähe schaut so viele Tage voraus. */
export const NAEHE_TAGE = 14;
/**
 * Ohne Zeitschätzung: so viele Stunden Arbeit nimmt die Rechnung für eine Prüfung bzw. Abgabe an (Max 11.12.).
 * Nur intern für die Reihenfolge, nie als Schätzung angezeigt (Fokuszeit bleibt bei der eigenen Schätzung).
 */
export const STANDARD_AUFWAND_STUNDEN = { PRUEFUNG: 20, ABGABE: 5 } as const;
/** Stufe 2: Prüfungen in so vielen Tagen, Abgaben in so vielen Tagen stehen über normalen Aufgaben. */
export const BALD_TAGE = { PRUEFUNG: 14, ABGABE: 7 } as const;
/** Bis so viele Tage nach der Frist gilt etwas noch als „heute dran“ (danach liegt es in „Überfällig“). */
export const NOCH_DRAN_TAGE = 2;

const WICHTIGKEIT_PUNKTE = { NIEDRIG: 0, MITTEL: 15, HOCH: 30 } as const;

export type DringlichkeitTeile = {
  zeitdruck: number;
  naehe: number;
  puffer: number;
  wichtigkeit: number;
  zeitraum: number;
  note: number;
  alter: number;
};

/** Rechnet die Restarbeit mit dem Standard-Aufwand, weil keine eigene Zeitschätzung da ist? */
export function aufwandIstStandard(a: Aufgabe): boolean {
  return !(a.zeitschaetzungMin !== null && a.zeitschaetzungMin > 0) && a.art !== "AUFGABE" && !a.istUnteraufgabe;
}

/**
 * Restarbeit R in Stunden: eigene Zeitschätzung mal offener Anteil der Unteraufgaben. Ohne Schätzung bei
 * Prüfung und Abgabe der Standard-Aufwand mal offener Anteil, sonst 30 Minuten je offene Unteraufgabe.
 */
export function restarbeitStunden(a: Aufgabe): number {
  const { gesamt, erledigt } = a.unteraufgaben;
  const offen = Math.max(0, gesamt - erledigt);
  const offenerAnteil = gesamt > 0 ? offen / gesamt : 1;
  if (a.zeitschaetzungMin !== null && a.zeitschaetzungMin > 0) return (a.zeitschaetzungMin / 60) * offenerAnteil;
  if (aufwandIstStandard(a) && a.art !== "AUFGABE") return STANDARD_AUFWAND_STUNDEN[a.art] * offenerAnteil;
  return offen * STUNDEN_PRO_UNTERAUFGABE;
}

/** Zieltermin für T: eigene Deadline, sonst echte Deadline, sonst Ende des Bearbeitungszeitraums. */
function zielZeitpunkt(a: Aufgabe): Date | null {
  if (a.selbstBis) return new Date(a.selbstBis);
  if (a.fertigBis) return new Date(a.fertigBis);
  if (a.bearbeitungBis) return berlinMitternacht(a.bearbeitungBis);
  return null;
}

/** Tage übrig T (Kalendertage in Berlin), mindestens 1. null ohne jedes Datum. */
export function tageUebrig(a: Aufgabe, jetzt: Date): number | null {
  const ziel = zielZeitpunkt(a);
  if (!ziel) return null;
  return Math.max(1, berlinTageZwischen(jetzt, ziel));
}

/** Tagesbedarf b = R ÷ T in Stunden pro Tag. Ohne Datum 0. */
export function tagesbedarf(a: Aufgabe, jetzt: Date): number {
  const t = tageUebrig(a, jetzt);
  if (t === null) return 0;
  return restarbeitStunden(a) / t;
}

function zeitraumLaeuft(a: Aufgabe, heute: string): boolean {
  if (!a.bearbeitungVon && !a.bearbeitungBis) return false;
  return (!a.bearbeitungVon || a.bearbeitungVon <= heute) && (!a.bearbeitungBis || heute <= a.bearbeitungBis);
}

function hatKeinDatum(a: Aufgabe): boolean {
  return !a.fertigBis && !a.selbstBis && !a.bearbeitungVon && !a.bearbeitungBis;
}

/** Kalendertage von heute bis zum Zeitpunkt (negativ = vorbei), null ohne Zeitpunkt. */
function tageBis(iso: string | null, jetzt: Date): number | null {
  return iso ? berlinTageZwischen(jetzt, new Date(iso)) : null;
}

/** Heute oder in den letzten 2 Tagen fällig (noch nicht in „Überfällig“), oder eigene Deadline heute. */
function faelligHeute(a: Aufgabe, jetzt: Date): boolean {
  const echt = tageBis(a.fertigBis, jetzt);
  return (echt !== null && echt <= 0 && echt >= -NOCH_DRAN_TAGE) || tageBis(a.selbstBis, jetzt) === 0;
}

/**
 * Eltern, unter denen heute etwas fällig ist, als „quelle:id“. Eine Unteraufgabe, die heute dran ist,
 * hebt ihre Abgabe, Prüfung oder Aufgabe in Stufe 1.
 */
export function elternHeuteDran(alle: readonly Aufgabe[], jetzt: Date): Set<string> {
  const eltern = new Set<string>();
  for (const a of alle) if (a.eltern && !a.erledigt && faelligHeute(a, jetzt)) eltern.add(a.eltern);
  return eltern;
}

export type Stufe = 1 | 2 | 3;

/**
 * Stufe zuerst, Punkte danach (Max 11.12.):
 *   1 heute dran (egal welche Art, auch über eine Unteraufgabe),
 *   2 Prüfung in den nächsten 14 Tagen, Abgabe in den nächsten 7 Tagen,
 *   3 alles andere.
 */
export function stufe(a: Aufgabe, jetzt: Date, heuteDran: ReadonlySet<string> = new Set()): Stufe {
  if (faelligHeute(a, jetzt) || heuteDran.has(`${a.quelle}:${a.id}`)) return 1;
  const tage = tageBis(a.fertigBis, jetzt);
  if (a.art !== "AUFGABE" && tage !== null && tage >= 0 && tage <= BALD_TAGE[a.art]) return 2;
  return 3;
}

/** Alle Teile einzeln, ungerundet. Ohne Überlast (Max 11.12.): jede Aufgabe zählt nur mit ihrem eigenen Bedarf. */
export function dringlichkeitTeile(a: Aufgabe, jetzt: Date): DringlichkeitTeile {
  const heute = berlinDatum(jetzt);
  const t = tageUebrig(a, jetzt);
  const b = tagesbedarf(a, jetzt);

  const zeitdruck = 50 * Math.min(1, b / TAGESMASS_STUNDEN);
  const naehe = t !== null && t <= NAEHE_TAGE ? 20 * (1 - t / NAEHE_TAGE) ** 2 : 0;

  const jetztMs = jetzt.getTime();
  const puffer =
    a.selbstBis && a.fertigBis && new Date(a.selbstBis).getTime() < jetztMs && new Date(a.fertigBis).getTime() > jetztMs ? 10 : 0;

  let zeitraum = 0;
  if (a.bearbeitungVon && heute < a.bearbeitungVon) zeitraum = -15;
  else if (zeitraumLaeuft(a, heute)) zeitraum = 10;

  const note = a.art === "AUFGABE" ? 0 : Math.max(5, 40 * ((a.gewichtung ?? 0) / 100));

  const alter = hatKeinDatum(a) ? Math.min(20, Math.max(0, berlinTageZwischen(new Date(a.erstelltAm), jetzt))) : 0;

  return { zeitdruck, naehe, puffer, wichtigkeit: WICHTIGKEIT_PUNKTE[a.wichtigkeit], zeitraum, note, alter };
}

/** Sortierwert = Summe aller Teile (ungerundet, keine Obergrenze). */
export function dringlichkeit(a: Aufgabe, jetzt: Date): number {
  const t = dringlichkeitTeile(a, jetzt);
  return t.zeitdruck + t.naehe + t.puffer + t.wichtigkeit + t.zeitraum + t.note + t.alter;
}

/**
 * Sortiert nach Stufe, innerhalb der Stufe absteigend nach Punkten. `alle` liefert die Unteraufgaben,
 * die ihre Eltern in Stufe 1 heben (Standard: die Liste selbst).
 */
export function nachDringlichkeit<A extends Aufgabe>(aufgaben: readonly A[], jetzt: Date, alle: readonly Aufgabe[] = aufgaben): A[] {
  const heuteDran = elternHeuteDran(alle, jetzt);
  const werte = new Map(aufgaben.map((a) => [a, { stufe: stufe(a, jetzt, heuteDran), punkte: dringlichkeit(a, jetzt) }]));
  return [...aufgaben].sort((x, y) => {
    const wx = werte.get(x)!;
    const wy = werte.get(y)!;
    return wx.stufe - wy.stufe || wy.punkte - wx.punkte || x.titel.localeCompare(y.titel, "de");
  });
}

const zahl = (n: number) => String(n).replace(".", ",");

/** „heute“, „morgen“, „in 3 Tagen“, „seit gestern“, „seit 2 Tagen“ */
function wannText(tage: number): string {
  if (tage === 0) return "heute";
  if (tage === 1) return "morgen";
  if (tage === -1) return "seit gestern";
  return tage < 0 ? `seit ${-tage} Tagen` : `in ${tage} Tagen`;
}

/**
 * Warum steht eine Aufgabe oben? Zuerst die Stufe, wenn sie den Ausschlag gibt („heute fällig“,
 * „Prüfung in 7 Tagen“), dann die größten Teile der Punkte in Worten, höchstens zwei Gründe.
 * Ein Standard-Aufwand heißt „ca. … (Standard)“, damit er nicht wie eine eigene Schätzung aussieht.
 */
export function dringlichkeitGrund(a: Aufgabe, jetzt: Date, heuteDran: ReadonlySet<string> = new Set()): string[] {
  const teile = dringlichkeitTeile(a, jetzt);
  const s = stufe(a, jetzt, heuteDran);
  const echt = tageBis(a.fertigBis, jetzt);
  const ziel = zielZeitpunkt(a);
  const zielTage = ziel ? berlinTageZwischen(jetzt, ziel) : null;
  const vorne: string[] = [];
  const gruende: { punkte: number; text: string }[] = [];

  if (s === 1) {
    if (echt !== null && echt <= 0 && echt >= -NOCH_DRAN_TAGE) vorne.push(echt === 0 ? "heute fällig" : `fällig ${wannText(echt)}`);
    else if (tageBis(a.selbstBis, jetzt) === 0) vorne.push("eigene Deadline heute");
    else vorne.push("Unteraufgabe heute fällig");
  } else if (s === 2 && echt !== null) {
    vorne.push(`${a.art === "PRUEFUNG" ? "Prüfung" : "Abgabe"} ${wannText(echt)}`);
  }

  const stunden = Math.round(restarbeitStunden(a) * 2) / 2;
  if (teile.zeitdruck >= 10 && zielTage !== null) {
    const arbeit = `${aufwandIstStandard(a) ? "ca. " : ""}${zahl(stunden)} h ${a.art === "PRUEFUNG" ? "Lernen" : "Arbeit"}`;
    // Das Datum steht schon vorne, wenn die Stufe es nennt; eine frühere eigene Deadline kommt trotzdem dazu
    const schonVorne = s !== 3 && vorne.length > 0 && zielTage === echt;
    const bis = schonVorne ? "" : zielTage <= 0 ? " bis heute" : zielTage === 1 ? " bis morgen" : ` in ${zielTage} Tagen`;
    gruende.push({ punkte: teile.zeitdruck, text: `${arbeit}${bis}${aufwandIstStandard(a) ? " (Standard)" : ""}` });
  } else if (s === 3 && teile.naehe >= 4 && zielTage !== null) {
    gruende.push({ punkte: teile.naehe, text: `fällig ${wannText(Math.max(0, zielTage))}` });
  }
  if (teile.puffer > 0) gruende.push({ punkte: teile.puffer + 1, text: "eigene Deadline vorbei" });
  if (a.art !== "AUFGABE" && a.gewichtung) gruende.push({ punkte: teile.note, text: `${zahl(a.gewichtung)} % der Note` });
  if (a.wichtigkeit === "HOCH") gruende.push({ punkte: teile.wichtigkeit, text: "als wichtig markiert" });
  if (teile.zeitraum > 0) gruende.push({ punkte: teile.zeitraum, text: "Bearbeitungszeitraum läuft" });
  if (teile.alter >= 7) gruende.push({ punkte: teile.alter, text: `liegt seit ${Math.round(teile.alter)} Tagen` });
  const rest = gruende.sort((x, y) => y.punkte - x.punkte).map((g) => g.text);
  return [...vorne, ...rest].slice(0, 2);
}
