"use server";

import { materialPapierkorb } from "@/app/(hubs)/dateiablage/workflow-actions";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { themenAktualisieren } from "@/lib/ki/gedaechtnis-server";
import { createClient } from "@/lib/supabase/server";
import {
  bewerten,
  boxAusIntervall,
  istBewertung,
  NOCHMAL_MINUTEN,
  STREAK_MIN_KARTEN,
  type Bewertung,
  type KartenStand,
} from "@/lib/karteikarten/wiederholung";
import { lernaktivitaetVermerken } from "@/lib/hubs/lernaktivitaet";
import { berlinDatum, berlinMitternacht, berlinTageZwischen } from "@/lib/zeit";
import type { Tables } from "@/lib/supabase/types";

export type Stapel = Tables<"kk_stapel">;
export type Karte = Tables<"kk_karte">;

async function nutzer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return { supabase, userId: user.id };
}

function pflichttext(wert: string, feld: string, max: number) {
  const text = wert.trim();
  if (!text) throw new Error(`${feld} darf nicht leer sein.`);
  if (text.length > max) throw new Error(`${feld} ist zu lang.`);
  return text;
}

/** KK-01 */
export async function stapelAnlegen(name: string, fachId: string | null): Promise<Stapel> {
  const { supabase, userId } = await nutzer();
  const { data, error } = await supabase
    .from("kk_stapel")
    .insert({ user_id: userId, name: pflichttext(name, "Name", 120), fach_id: fachId || null })
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/karteikarten");
  return data;
}

export async function stapelBearbeiten(id: string, name: string, fachId: string | null) {
  const { supabase } = await nutzer();
  const { error } = await supabase
    .from("kk_stapel")
    .update({ name: pflichttext(name, "Name", 120), fach_id: fachId || null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/karteikarten");
  revalidatePath(`/karteikarten/${id}`);
}

export async function stapelLoeschen(id: string) {
  await materialPapierkorb({ art: "stapel", id }, true);
  revalidatePath("/karteikarten");
}

/** KK-02 */
export async function karteAnlegen(stapelId: string, vorderseite: string, rueckseite: string): Promise<Karte> {
  const { supabase, userId } = await nutzer();
  const { data, error } = await supabase
    .from("kk_karte")
    .insert({
      user_id: userId,
      stapel_id: stapelId,
      vorderseite: pflichttext(vorderseite, "Vorderseite", 5000),
      rueckseite: pflichttext(rueckseite, "Rückseite", 5000),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  // Stapel als geändert markieren (Sortierung der Übersicht)
  await supabase.from("kk_stapel").update({ geaendert_am: new Date().toISOString() }).eq("id", stapelId);
  revalidatePath("/karteikarten");
  revalidatePath(`/karteikarten/${stapelId}`);
  return data;
}

/** KK-03 */
export async function karteBearbeiten(id: string, vorderseite: string, rueckseite: string): Promise<Karte> {
  const { supabase } = await nutzer();
  const { data, error } = await supabase
    .from("kk_karte")
    .update({
      vorderseite: pflichttext(vorderseite, "Vorderseite", 5000),
      rueckseite: pflichttext(rueckseite, "Rückseite", 5000),
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  revalidatePath(`/karteikarten/${data.stapel_id}`);
  return data;
}

export async function karteLoeschen(id: string) {
  const { supabase } = await nutzer();
  const { data, error } = await supabase.from("kk_karte").delete().eq("id", id).select("stapel_id").maybeSingle();
  if (error) throw new Error(error.message);
  revalidatePath("/karteikarten");
  if (data) revalidatePath(`/karteikarten/${data.stapel_id}`);
}

/**
 * KK-04/KK-05: Bewertung sofort speichern, damit ein Abbruch nichts verliert.
 * Gibt den neuen Stand zurück (für die Anzeige im Lernmodus).
 */
export async function karteBeantworten(id: string, bewertung: Bewertung): Promise<KartenStand & { naechste_abfrage: string }> {
  if (!istBewertung(bewertung)) throw new Error("Ungültige Bewertung");
  const { supabase } = await nutzer();
  const { data: karte, error: ladeFehler } = await supabase
    .from("kk_karte")
    .select("intervall_tage, leichtigkeit, wiederholungen, fehler, zuletzt_gelernt")
    .eq("id", id)
    .single();
  if (ladeFehler) throw new Error(ladeFehler.message);
  const jetzt = new Date();
  const tageSeit = karte.zuletzt_gelernt ? berlinTageZwischen(new Date(karte.zuletzt_gelernt), jetzt) : null;
  const stand = bewerten(karte, bewertung, tageSeit);
  const naechste =
    stand.intervall_tage === 0
      ? new Date(jetzt.getTime() + NOCHMAL_MINUTEN * 60_000)
      : berlinMitternacht(berlinDatum(), stand.intervall_tage);
  const { error } = await supabase
    .from("kk_karte")
    .update({
      ...stand,
      box: boxAusIntervall(stand.intervall_tage),
      naechste_abfrage: naechste.toISOString(),
      zuletzt_gelernt: jetzt.toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // Persönliches Modell: Ergebnis zählt für das Thema des Stapels (nach der Antwort, blockiert nichts)
  after(async () => {
    const { data: k } = await supabase.from("kk_karte").select("user_id, vorderseite, stapel:stapel_id(name, fach_id)").eq("id", id).maybeSingle();
    const st = k?.stapel as { name?: string; fach_id?: string | null } | null;
    if (!k || !st?.name) return;
    const punkte = { 1: 0, 2: 0.5, 3: 0.8, 4: 1 }[bewertung];
    await themenAktualisieren(supabase, k.user_id, st.fach_id ?? null, [{ thema: st.name, punkte, fehler: bewertung === 1 ? k.vorderseite.slice(0, 160) : null }]).catch(() => undefined);
  });
  return { ...stand, naechste_abfrage: naechste.toISOString() };
}

/**
 * Strg Z in der Lernrunde (FEA-174): die letzte Bewertung zurücknehmen, also den Stand von davor wiederherstellen.
 * Nur eigene Karten (RLS); Werte werden geprüft. Der Themenstand der KI bleibt (läuft schon im Hintergrund).
 */
export async function bewertungZuruecknehmen(
  id: string,
  vorher: KartenStand & { naechste_abfrage: string; zuletzt_gelernt: string | null },
) {
  const zahl = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
  const datum = (d: unknown) => typeof d === "string" && !Number.isNaN(Date.parse(d));
  if (
    !zahl(vorher.intervall_tage, 0, 3650) ||
    !zahl(vorher.leichtigkeit, 1, 5) ||
    !zahl(vorher.wiederholungen, 0, 10_000) ||
    !zahl(vorher.fehler, 0, 10_000) ||
    !datum(vorher.naechste_abfrage) ||
    (vorher.zuletzt_gelernt !== null && !datum(vorher.zuletzt_gelernt))
  ) {
    throw new Error("Ungültiger Stand");
  }
  const { supabase } = await nutzer();
  const { error } = await supabase
    .from("kk_karte")
    .update({
      intervall_tage: vorher.intervall_tage,
      leichtigkeit: vorher.leichtigkeit,
      wiederholungen: vorher.wiederholungen,
      fehler: vorher.fehler,
      box: boxAusIntervall(vorher.intervall_tage),
      naechste_abfrage: vorher.naechste_abfrage,
      zuletzt_gelernt: vorher.zuletzt_gelernt,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** KK-06: Lernrunde abgeschlossen – ab 10 Karten zählt sie für den Streak. Eine Runde kann mehrere Stapel umfassen. */
export async function lernrundeAbschliessen(stapelIds: string | string[], anzahlKarten: number) {
  const { supabase, userId } = await nutzer();
  if (anzahlKarten >= STREAK_MIN_KARTEN) await lernaktivitaetVermerken(supabase, userId);
  revalidatePath("/karteikarten");
  for (const id of ([] as string[]).concat(stapelIds).slice(0, 50)) revalidatePath(`/karteikarten/${id}`);
}
