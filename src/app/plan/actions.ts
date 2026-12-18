"use server";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";
import { blockPruefen, type PlanAufgabeTyp } from "@/lib/tagesplan-bloecke";
import { berlinDatum, berlinMitternacht } from "@/lib/zeit";
import type { PlanAufgabe } from "@/lib/plan-eingabe";

/** FEA-139: Plan-Blöcke in „Dein Tag“. Jede Action prüft die Anmeldung selbst; RLS sichert zusätzlich ab. */

type Antwort<T> = { ok: true; daten: T } | { ok: false; fehler: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPEN: PlanAufgabeTyp[] = ["todo", "deadline", "pruefung"];

async function angemeldet() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, userId: user.id } : null;
}

export type PlanBlockNeu = {
  datum: string;
  von: string;
  dauerMin: number;
  titel: string;
  fachId?: string | null;
  aufgabeTyp?: PlanAufgabeTyp | null;
  aufgabeId?: string | null;
};

export async function planBlockAnlegen(e: PlanBlockNeu): Promise<Antwort<Tables<"plan_block">>> {
  const a = await angemeldet();
  if (!a) return { ok: false, fehler: "Bitte melde dich erneut an." };
  return blockEinfuegen(a, e, null, false);
}

/** Gemeinsamer Insert; `zurueckDatum` erlaubt beim Wiederherstellen den ursprünglichen (auch vergangenen) Tag */
async function blockEinfuegen(
  a: NonNullable<Awaited<ReturnType<typeof angemeldet>>>,
  e: PlanBlockNeu,
  zurueckDatum: string | null,
  erledigt: boolean,
): Promise<Antwort<Tables<"plan_block">>> {
  const g = blockPruefen(e, new Date(), zurueckDatum);
  if (!g.ok) return g;
  const fachId = typeof e.fachId === "string" && UUID.test(e.fachId) ? e.fachId : null;
  const mitAufgabe = typeof e.aufgabeId === "string" && UUID.test(e.aufgabeId) && TYPEN.includes(e.aufgabeTyp as PlanAufgabeTyp);
  const { data, error } = await a.supabase
    .from("plan_block")
    .insert({
      user_id: a.userId,
      datum: g.datum,
      von: g.von,
      bis: g.bis,
      titel: g.titel,
      fach_id: fachId,
      aufgabe_typ: mitAufgabe ? (e.aufgabeTyp as PlanAufgabeTyp) : null,
      aufgabe_id: mitAufgabe ? (e.aufgabeId as string) : null,
      erledigt,
    })
    .select("*")
    .single();
  if (error) return { ok: false, fehler: "Der Block ließ sich nicht anlegen." };
  return { ok: true, daten: data };
}

export type PlanBlockAenderung = { datum: string; von: string; dauerMin: number; titel: string; erledigt: boolean };

export async function planBlockAendern(id: string, e: PlanBlockAenderung): Promise<Antwort<Tables<"plan_block">>> {
  const a = await angemeldet();
  if (!a) return { ok: false, fehler: "Bitte melde dich erneut an." };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, fehler: "Unbekannter Block." };
  // Ein vergangener Block bleibt bearbeitbar (abhaken, Titel), solange er auf seinem Tag bleibt
  const { data: bisher } = await a.supabase.from("plan_block").select("datum").eq("id", id).eq("user_id", a.userId).maybeSingle();
  if (!bisher) return { ok: false, fehler: "Unbekannter Block." };
  const g = blockPruefen(e, new Date(), bisher.datum);
  if (!g.ok) return g;
  const { data, error } = await a.supabase
    .from("plan_block")
    .update({ datum: g.datum, von: g.von, bis: g.bis, titel: g.titel, erledigt: e.erledigt === true })
    .eq("id", id)
    .eq("user_id", a.userId)
    .select("*")
    .single();
  if (error) return { ok: false, fehler: "Der Block ließ sich nicht speichern." };
  return { ok: true, daten: data };
}

export async function planBlockLoeschen(id: string): Promise<Antwort<null>> {
  const a = await angemeldet();
  if (!a) return { ok: false, fehler: "Bitte melde dich erneut an." };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false, fehler: "Unbekannter Block." };
  const { error } = await a.supabase.from("plan_block").delete().eq("id", id).eq("user_id", a.userId);
  if (error) return { ok: false, fehler: "Der Block ließ sich nicht entfernen." };
  return { ok: true, daten: null };
}

/** Rückgängig nach dem Entfernen: denselben Block wieder anlegen (neue id) */
export async function planBlockWiederherstellen(b: Tables<"plan_block">): Promise<Antwort<Tables<"plan_block">>> {
  const a = await angemeldet();
  if (!a) return { ok: false, fehler: "Bitte melde dich erneut an." };
  // Vergangene Tage nur so weit zurück, wie Hub und Zeitband sie zeigen (7 Tage); weiter vorn gilt der normale Planungsrahmen
  const heute = berlinDatum();
  const datum = typeof b?.datum === "string" ? b.datum : "";
  const zurueckDatum = datum >= berlinDatum(berlinMitternacht(heute, -7)) && datum < heute ? datum : null;
  const von = typeof b?.von === "string" ? b.von.slice(0, 5) : "";
  const bis = typeof b?.bis === "string" ? b.bis.slice(0, 5) : "";
  const [vh, vm] = von.split(":").map(Number);
  const [bh, bm] = bis.split(":").map(Number);
  const dauerMin = bh * 60 + bm - (vh * 60 + vm);
  return blockEinfuegen(a, {
    datum,
    von,
    dauerMin: Number.isFinite(dauerMin) ? dauerMin : 0,
    titel: b?.titel,
    fachId: b?.fach_id,
    aufgabeTyp: b?.aufgabe_typ as PlanAufgabeTyp | null,
    aufgabeId: b?.aufgabe_id,
  }, zurueckDatum, b?.erledigt === true);
}

/** Offene Aufgaben für den Verknüpfungs-Vorschlag in Strg+O (Paket 7): To-dos und Fristen, höchstens je 100 */
export async function planAufgabenLaden(): Promise<PlanAufgabe[]> {
  const a = await angemeldet();
  if (!a) return [];
  const [todos, fristen] = await Promise.all([
    a.supabase.from("todo").select("id, titel, fach_id").eq("erledigt", false).order("erstellt_am", { ascending: false }).limit(100),
    a.supabase.from("deadline").select("id, titel, fach_id").eq("erledigt", false).order("faellig_am").limit(100),
  ]);
  return [
    ...(fristen.data ?? []).map((x) => ({ typ: "deadline" as const, id: x.id, titel: x.titel, fachId: x.fach_id })),
    ...(todos.data ?? []).map((x) => ({ typ: "todo" as const, id: x.id, titel: x.titel, fachId: x.fach_id })),
  ];
}
