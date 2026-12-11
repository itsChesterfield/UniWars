/**
 * Prüft die Eingaben aus dem Dialog „Aufgabe bearbeiten“, bevor sie gespeichert werden.
 * Reine Funktion, getestet in aufgabe-eingabe.test.ts.
 */
import type { AufgabeQuelle, Wichtigkeit } from "./aufgabe.ts";
import { istAlteRegel, regelGueltig } from "./wiederholung.ts";

export type AufgabeEingabe = {
  titel: string;
  fachId: string | null;
  /** ISO-Zeitpunkt der echten Deadline bzw. des Prüfungstermins */
  fertigBis: string | null;
  selbstBis: string | null;
  bearbeitungVon: string | null;
  bearbeitungBis: string | null;
  zeitschaetzungMin: number | null;
  wichtigkeit: Wichtigkeit;
  /** "jede:1:woche" usw., leer = keine Wiederholung; das alte Format bleibt erhalten, wenn es unverändert zurückkommt */
  wiederholRegel?: string | null;
  /** Abgabe und Prüfung: Gewichtung der Note in Prozent; undefined lässt sie, wie sie ist (Paket 5) */
  gewichtung?: number | null;
};

export type Geprueft = { ok: true; wert: AufgabeEingabe } | { ok: false; fehler: string };

const TAG = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WICHTIGKEITEN: readonly Wichtigkeit[] = ["HOCH", "MITTEL", "NIEDRIG"];

function zeitpunkt(wert: string | null): string | null | undefined {
  if (wert === null || wert === "") return null;
  const d = new Date(wert);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function tag(wert: string | null): string | null | undefined {
  if (wert === null || wert === "") return null;
  if (!TAG.test(wert)) return undefined;
  const d = new Date(`${wert}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== wert ? undefined : wert;
}

/** Deadline und Prüfung brauchen einen Termin, Prüfung und Abgabe (Hauptaufgabe vom Typ Abgabe) auch ein Fach. */
export function aufgabeEingabePruefen(quelle: AufgabeQuelle, roh: AufgabeEingabe, art: { abgabe?: boolean } = {}): Geprueft {
  const titel = (roh.titel ?? "").trim();
  if (!titel) return { ok: false, fehler: "Bitte gib einen Titel ein." };
  if (titel.length > 200) return { ok: false, fehler: "Der Titel darf höchstens 200 Zeichen haben." };

  const fachId = roh.fachId || null;
  if (fachId !== null && !UUID.test(fachId)) return { ok: false, fehler: "Dieses Fach gibt es nicht." };
  if (quelle === "pruefung" && !fachId) return { ok: false, fehler: "Eine Prüfung braucht ein Fach." };
  if (art.abgabe && !fachId) return { ok: false, fehler: "Eine Abgabe braucht ein Fach." };

  const gewichtung = roh.gewichtung;
  if (gewichtung !== undefined && gewichtung !== null) {
    if (quelle === "pruefung" ? false : !art.abgabe) return { ok: false, fehler: "Eine Gewichtung haben nur Abgaben und Prüfungen." };
    if (!Number.isFinite(gewichtung) || gewichtung < 0 || gewichtung > 100) return { ok: false, fehler: "Bitte gib die Gewichtung in Prozent an, zwischen 0 und 100." };
  }

  const fertigBis = zeitpunkt(roh.fertigBis);
  const selbstBis = zeitpunkt(roh.selbstBis);
  if (fertigBis === undefined || selbstBis === undefined) return { ok: false, fehler: "Bitte prüfe die Daten." };
  if (quelle !== "todo" && !fertigBis) return { ok: false, fehler: quelle === "pruefung" ? "Eine Prüfung braucht einen Termin." : "Bitte gib an, bis wann es fertig sein muss." };

  const bearbeitungVon = tag(roh.bearbeitungVon);
  const bearbeitungBis = tag(roh.bearbeitungBis);
  if (bearbeitungVon === undefined || bearbeitungBis === undefined) return { ok: false, fehler: "Bitte prüfe den Bearbeitungszeitraum." };
  if (bearbeitungVon && bearbeitungBis && bearbeitungBis < bearbeitungVon) return { ok: false, fehler: "Der Zeitraum endet vor seinem Beginn." };

  const minuten = roh.zeitschaetzungMin;
  if (minuten !== null && (!Number.isInteger(minuten) || minuten < 1 || minuten > 60000)) {
    return { ok: false, fehler: "Die Zeitschätzung muss zwischen 1 Minute und 1000 Stunden liegen." };
  }

  if (!WICHTIGKEITEN.includes(roh.wichtigkeit)) return { ok: false, fehler: "Bitte wähle eine Wichtigkeit." };

  const regelRoh = roh.wiederholRegel || null;
  if (regelRoh !== null && quelle === "pruefung") return { ok: false, fehler: "Prüfungen wiederholen sich nicht." };
  if (regelRoh !== null && !istAlteRegel(regelRoh) && !regelGueltig(regelRoh)) return { ok: false, fehler: "Diese Wiederholung gibt es nicht." };
  if (regelRoh !== null && !istAlteRegel(regelRoh) && !fertigBis && !bearbeitungVon && !bearbeitungBis) {
    return { ok: false, fehler: "Eine Wiederholung braucht ein Datum oder einen Zeitraum." };
  }

  return {
    ok: true,
    wert: { titel, fachId, fertigBis, selbstBis, bearbeitungVon, bearbeitungBis, zeitschaetzungMin: minuten, wichtigkeit: roh.wichtigkeit, wiederholRegel: regelRoh, gewichtung },
  };
}

/** Prüft einen neuen Bearbeitungszeitraum („Neu planen“). */
export function zeitraumPruefen(von: string, bis: string): { ok: true } | { ok: false; fehler: string } {
  const a = tag(von);
  const b = tag(bis);
  if (!a || !b) return { ok: false, fehler: "Bitte gib Beginn und Ende an." };
  if (b < a) return { ok: false, fehler: "Der Zeitraum endet vor seinem Beginn." };
  return { ok: true };
}
