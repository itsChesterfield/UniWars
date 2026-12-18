/**
 * FEA-139 (Paket 5): Plan-Blöcke für „Dein Tag“. Nur Regeln, ohne React und Supabase, getestet in
 * tagesplan-bloecke.test.ts. Zeiten sind Berliner Wanduhrzeit (Spalten `von`/`bis` vom Typ time),
 * deshalb ändert die Zeitumstellung an einem Block nichts.
 */
import { berlinDatum } from "./zeit.ts";
import type { Ereignis } from "./hub-buehne.ts";

/** Dauer eines neuen Blocks ohne Zeitschätzung (bisheriger Wert beim Einplanen: eine Stunde) */
export const PLAN_STANDARD_MIN = 60;
/** So weit voraus lässt sich planen (Entscheidung 3.5): heute und die nächsten 14 Tage, nicht rückwärts */
export const PLAN_TAGE_VORAUS = 14;
/** Raster beim Einplanen und Verschieben */
export const PLAN_RASTER_MIN = 15;

export type PlanAufgabeTyp = "todo" | "deadline" | "pruefung";

export type PlanBlock = {
  id: string;
  datum: string;
  /** „HH:MM“ oder „HH:MM:SS“ */
  von: string;
  bis: string;
  titel: string;
  fach_id: string | null;
  erledigt: boolean;
  aufgabe_typ: string | null;
  aufgabe_id: string | null;
};

/** „10:30:00“ → 10.5 */
export function stundeAus(zeit: string): number {
  const [h, m] = zeit.split(":").map(Number);
  return (h || 0) + (m || 0) / 60;
}

/** 10.5 → „10:30“ (auf volle Minuten) */
export function zeitAus(stunde: number): string {
  const min = Math.round(Math.min(24 * 60 - 1, Math.max(0, stunde * 60)));
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** Plan-Blöcke eines Tages als Einträge für `tagesplan()` */
export function bloeckeAlsEreignisse(bloecke: readonly PlanBlock[], datum: string): Ereignis[] {
  return bloecke
    .filter((b) => b.datum === datum)
    .map((b) => ({
      id: b.id,
      von: stundeAus(b.von),
      bis: stundeAus(b.bis),
      titel: b.titel,
      ort: b.erledigt ? "erledigt" : "",
      fachId: b.fach_id,
      art: "plan" as const,
      erledigt: b.erledigt,
    }))
    .sort((a, b) => a.von - b.von);
}

/** Dauer in Minuten für einen neuen Block: die Zeitschätzung der Aufgabe, sonst eine Stunde; auf das Raster gerundet */
export function standardDauer(aufgabe: { zeitschaetzungMin?: number | null } | null | undefined): number {
  const s = aufgabe?.zeitschaetzungMin;
  if (typeof s !== "number" || !Number.isFinite(s) || s <= 0) return PLAN_STANDARD_MIN;
  return Math.min(12 * 60, Math.max(PLAN_RASTER_MIN, Math.round(s / PLAN_RASTER_MIN) * PLAN_RASTER_MIN));
}

/**
 * Freie Lücken im Fenster (Stunden), längste zuerst nicht nötig: in zeitlicher Reihenfolge.
 * Ausgefallene Termine und erledigte Plan-Blöcke belegen nichts. `ab` schneidet die Vergangenheit ab (heute).
 * Lücken kürzer als `mindestMin` fallen weg.
 */
export function freieLuecken(
  ereignisse: readonly (Pick<Ereignis, "von" | "bis" | "art" | "status"> & { erledigt?: boolean })[],
  fenster: { von: number; bis: number },
  ab: number | null = null,
  mindestMin = PLAN_RASTER_MIN,
): { von: number; bis: number }[] {
  const start0 = Math.max(fenster.von, ab ?? fenster.von);
  const belegt = ereignisse
    .filter((e) => e.status?.besonderheit !== "AUSFALL" && !e.erledigt)
    .map((e) => ({ von: e.von, bis: e.art === "frist" ? e.von : e.bis }))
    .filter((e) => e.bis > e.von && e.bis > start0 && e.von < fenster.bis)
    .sort((a, b) => a.von - b.von);
  const luecken: { von: number; bis: number }[] = [];
  let start = start0;
  for (const b of [...belegt, { von: fenster.bis, bis: fenster.bis }]) {
    const ende = Math.min(b.von, fenster.bis);
    if ((ende - start) * 60 >= mindestMin - 1e-9) luecken.push({ von: start, bis: ende });
    start = Math.max(start, b.bis);
    if (start >= fenster.bis) break;
  }
  return luecken;
}

/** Kalendertage, die sich planen lassen: heute bis 14 Tage voraus (JJJJ-MM-TT, Berlin) */
export function planbareTage(jetzt: Date): string[] {
  const heute = berlinDatum(jetzt);
  const [j, m, t] = heute.split("-").map(Number);
  return Array.from({ length: PLAN_TAGE_VORAUS + 1 }, (_, i) => new Date(Date.UTC(j, m - 1, t + i)).toISOString().slice(0, 10));
}

export function istPlanbar(datum: string, jetzt: Date): boolean {
  return planbareTage(jetzt).includes(datum);
}

/**
 * Prüft einen neuen oder geänderten Block (für die Server Actions). Liefert die bereinigten Werte oder einen Fehlertext.
 * Zeiten auf das Raster, Ende spätestens 23:59, Titel 1 bis 200 Zeichen.
 * `bisherigesDatum`: beim Ändern darf ein Block seinen bisherigen Tag behalten, auch wenn der schon vorbei ist.
 */
export function blockPruefen(
  e: { datum: unknown; von: unknown; dauerMin: unknown; titel: unknown },
  jetzt: Date,
  bisherigesDatum: string | null = null,
): { ok: true; datum: string; von: string; bis: string; titel: string } | { ok: false; fehler: string } {
  const gleicherTag = typeof e.datum === "string" && e.datum === bisherigesDatum;
  if (typeof e.datum !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(e.datum) || (!gleicherTag && !istPlanbar(e.datum, jetzt))) {
    return { ok: false, fehler: `Planen geht nur für heute und die nächsten ${PLAN_TAGE_VORAUS} Tage.` };
  }
  if (typeof e.von !== "string" || !/^\d{2}:\d{2}(:\d{2})?$/.test(e.von)) return { ok: false, fehler: "Ungültiger Beginn." };
  const von = Math.round(stundeAus(e.von) * 60 / PLAN_RASTER_MIN) * PLAN_RASTER_MIN;
  if (typeof e.dauerMin !== "number" || !Number.isFinite(e.dauerMin) || e.dauerMin < PLAN_RASTER_MIN) return { ok: false, fehler: "Ein Block dauert mindestens 15 Minuten." };
  const dauer = Math.round(e.dauerMin / PLAN_RASTER_MIN) * PLAN_RASTER_MIN;
  const bis = Math.min(24 * 60 - 1, von + dauer);
  if (von < 0 || von >= 24 * 60 || bis <= von) return { ok: false, fehler: "Der Block muss am selben Tag enden." };
  const titel = typeof e.titel === "string" ? e.titel.trim() : "";
  if (!titel || titel.length > 200) return { ok: false, fehler: "Der Titel muss zwischen 1 und 200 Zeichen lang sein." };
  return { ok: true, datum: e.datum, von: zeitAus(von / 60), bis: zeitAus(bis / 60), titel };
}
