/**
 * Leere Note zu Abgabe und Prüfung (Paket 5, Konzept 7.1). Serverseitig, aber keine Server-Aktion:
 * wird nur aus den Aktionen in app/deadline und app/pruefung aufgerufen, die vorher angemeldet prüfen.
 * Regeln: Titel, Fach, Datum und Gewichtung ziehen auf die leere Note mit; eine eingetragene Note bleibt.
 */
import type { createClient } from "@/lib/supabase/server";
import { berlinDatum } from "@/lib/zeit";
import { GEWICHTUNG_FEHLER } from "@/lib/gewichtung";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export function gewichtungPruefen(wert: number | null | undefined) {
  if (wert === null || wert === undefined) return;
  if (!Number.isFinite(wert) || wert < 0 || wert > 100) throw new Error(GEWICHTUNG_FEHLER);
}

/** Eine Abgabe ist eine Hauptaufgabe vom Typ ABGABE; Unteraufgaben mit Frist tragen denselben Typ, zählen aber nicht. */
export function istHauptabgabe(d: { typ: string; todo_id?: string | null; pruefung_id?: string | null; parent_deadline_id?: string | null }) {
  return d.typ === "ABGABE" && !d.todo_id && !d.pruefung_id && !d.parent_deadline_id;
}

/**
 * Note einer Abgabe angleichen. gewichtung: undefined lässt das Gewicht, wie es ist (nur Titel, Fach, Datum ziehen mit);
 * 0 oder null heißt „zählt nicht“ und entfernt eine leere Note; eine Zahl legt sie an oder setzt das Gewicht.
 */
export async function abgabeNoteAbgleichen(
  supabase: Supabase,
  userId: string,
  d: { id: string; titel: string; fach_id: string | null; faellig_am: string },
  gewichtung: number | null | undefined,
) {
  const felder = { titel: d.titel, datum: berlinDatum(new Date(d.faellig_am)) };
  const { data: note } = await supabase.from("note").select("id, wert").eq("deadline_id", d.id).maybeSingle();
  if (gewichtung === undefined) {
    if (note && note.wert === null && d.fach_id) await supabase.from("note").update({ ...felder, fach_id: d.fach_id }).eq("id", note.id);
    return;
  }
  if (!gewichtung) {
    if (note && note.wert === null) await supabase.from("note").delete().eq("id", note.id);
    return;
  }
  if (!note) {
    if (!d.fach_id) return;
    const { error } = await supabase.from("note").insert({ user_id: userId, fach_id: d.fach_id, ...felder, gewicht: gewichtung, wert: null, deadline_id: d.id });
    if (error) throw new Error("Die Note zur Abgabe ließ sich nicht anlegen.");
    return;
  }
  // Gewicht gilt auch für eine eingetragene Note; Titel, Fach und Datum nur für eine leere
  await supabase
    .from("note")
    .update(note.wert === null && d.fach_id ? { ...felder, fach_id: d.fach_id, gewicht: gewichtung } : { gewicht: gewichtung })
    .eq("id", note.id);
}
