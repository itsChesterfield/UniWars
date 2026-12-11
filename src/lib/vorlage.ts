/**
 * Vorlagen für Aufgaben (Paket 4), z. B. „Hausarbeit“ mit Unteraufgaben.
 * Übernommen werden Titel, Art, Zeitschätzung und Unteraufgaben, nie ein Datum.
 * Reine Funktionen, getestet in vorlage.test.ts.
 */
import type { AufgabeArt } from "./aufgabe.ts";

export type Vorlage = {
  id: string;
  name: string;
  titel: string;
  art: AufgabeArt;
  zeitschaetzungMin: number | null;
  unteraufgaben: string[];
};

export type VorlageEingabe = Omit<Vorlage, "id">;

const ARTEN: readonly AufgabeArt[] = ["AUFGABE", "ABGABE", "PRUEFUNG"];
export const VORLAGE_GRENZEN = { name: 60, titel: 200, unteraufgabe: 200, unteraufgaben: 50 } as const;

export function vorlagePruefen(roh: VorlageEingabe): { ok: true; wert: VorlageEingabe } | { ok: false; fehler: string } {
  const name = (roh.name ?? "").trim();
  const titel = (roh.titel ?? "").trim();
  if (!name) return { ok: false, fehler: "Bitte gib der Vorlage einen Namen." };
  if (name.length > VORLAGE_GRENZEN.name) return { ok: false, fehler: "Der Name darf höchstens 60 Zeichen haben." };
  if (!titel) return { ok: false, fehler: "Bitte gib einen Titel ein." };
  if (titel.length > VORLAGE_GRENZEN.titel) return { ok: false, fehler: "Der Titel darf höchstens 200 Zeichen haben." };
  if (!ARTEN.includes(roh.art)) return { ok: false, fehler: "Bitte wähle eine Art." };
  const minuten = roh.zeitschaetzungMin;
  if (minuten !== null && (!Number.isInteger(minuten) || minuten < 1 || minuten > 60000)) {
    return { ok: false, fehler: "Die Zeitschätzung muss zwischen 1 Minute und 1000 Stunden liegen." };
  }
  const unteraufgaben = (roh.unteraufgaben ?? []).map((u) => String(u).trim()).filter(Boolean);
  if (unteraufgaben.length > VORLAGE_GRENZEN.unteraufgaben) return { ok: false, fehler: "Höchstens 50 Unteraufgaben." };
  if (unteraufgaben.some((u) => u.length > VORLAGE_GRENZEN.unteraufgabe)) return { ok: false, fehler: "Eine Unteraufgabe darf höchstens 200 Zeichen haben." };
  return { ok: true, wert: { name, titel, art: roh.art, zeitschaetzungMin: minuten, unteraufgaben } };
}

/** Zeile aus der Datenbank lesen; unbekannte Werte werden still übergangen. */
export function vorlageAusZeile(z: { id: string; name: string; titel: string; art: string; zeitschaetzung_min: number | null; unteraufgaben: unknown }): Vorlage {
  const art = ARTEN.includes(z.art as AufgabeArt) ? (z.art as AufgabeArt) : "AUFGABE";
  const unteraufgaben = Array.isArray(z.unteraufgaben) ? z.unteraufgaben.filter((u): u is string => typeof u === "string") : [];
  return { id: z.id, name: z.name, titel: z.titel, art, zeitschaetzungMin: z.zeitschaetzung_min, unteraufgaben };
}

/** Vorschlag aus einer bestehenden Aufgabe: Name = Titel (gekürzt), Unteraufgaben ohne doppelte. */
export function vorlageAusAufgabe(a: { titel: string; art: AufgabeArt; zeitschaetzungMin: number | null }, unteraufgaben: readonly string[]): VorlageEingabe {
  const titel = a.titel.trim().slice(0, VORLAGE_GRENZEN.titel);
  return {
    name: titel.slice(0, VORLAGE_GRENZEN.name),
    titel,
    art: a.art,
    zeitschaetzungMin: a.zeitschaetzungMin,
    unteraufgaben: [...new Set(unteraufgaben.map((u) => u.trim()).filter(Boolean))].slice(0, VORLAGE_GRENZEN.unteraufgaben),
  };
}

/** „/haus Freitag“ in der Schnellerfassung: Kürzel und Rest trennen. null, wenn die Eingabe nicht mit / beginnt. */
export function vorlageKuerzel(eingabe: string): { kuerzel: string; rest: string } | null {
  const m = /^\/(\S*)\s*([\s\S]*)$/.exec(eingabe.trim());
  if (!m) return null;
  return { kuerzel: m[1].toLowerCase(), rest: m[2].trim() };
}

/** Passende Vorlagen zu einem Kürzel: Anfang des Namens zuerst, dann irgendwo im Namen. */
export function vorlagenFinden<V extends { name: string }>(vorlagen: readonly V[], kuerzel: string): V[] {
  const k = kuerzel.toLowerCase().replace(/[-_]/g, " ");
  const name = (v: V) => v.name.toLowerCase();
  const kompakt = (s: string) => s.replace(/\s+/g, "");
  const vorne = vorlagen.filter((v) => name(v).startsWith(k) || kompakt(name(v)).startsWith(kompakt(k)));
  const drin = vorlagen.filter((v) => !vorne.includes(v) && name(v).includes(k));
  return [...vorne, ...drin];
}
