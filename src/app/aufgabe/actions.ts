"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { berlinDatum } from "@/lib/zeit";
import type { AufgabeQuelle } from "@/lib/aufgabe";
import { aufgabeEingabePruefen, zeitraumPruefen, type AufgabeEingabe } from "@/lib/aufgabe-eingabe";

const QUELLEN: readonly AufgabeQuelle[] = ["todo", "deadline", "pruefung"];

async function angemeldet() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return supabase;
}

/**
 * Speichert die Felder des gemeinsamen Typs „Aufgabe“ in der passenden Tabelle (Paket 3).
 * Wer die Zeile ändern darf, entscheidet RLS. Eine leere Note der Prüfung zieht mit.
 */
export async function aufgabeSpeichern(quelle: AufgabeQuelle, id: string, eingabe: AufgabeEingabe) {
  const supabase = await angemeldet();
  if (!QUELLEN.includes(quelle)) throw new Error("Unbekannte Art");
  const geprueft = aufgabeEingabePruefen(quelle, eingabe);
  if (!geprueft.ok) throw new Error(geprueft.fehler);
  const e = geprueft.wert;

  const gemeinsam = {
    titel: e.titel,
    fach_id: e.fachId,
    selbst_bis: e.selbstBis,
    bearbeitung_von: e.bearbeitungVon,
    bearbeitung_bis: e.bearbeitungBis,
    zeitschaetzung_min: e.zeitschaetzungMin,
    prioritaet: e.wichtigkeit,
  };

  if (quelle === "todo") {
    const { error } = await supabase.from("todo").update({ ...gemeinsam, faellig_am: e.fertigBis, wiederhol_regel: e.wiederholRegel ?? null }).eq("id", id);
    if (error) throw new Error("Speichern hat nicht geklappt.");
  } else if (quelle === "deadline") {
    const { error } = await supabase
      .from("deadline")
      .update({ ...gemeinsam, faellig_am: e.fertigBis as string, wiederhol_regel: e.wiederholRegel ?? null })
      .eq("id", id);
    if (error) throw new Error("Speichern hat nicht geklappt.");
  } else {
    const { data, error } = await supabase
      .from("pruefung")
      .update({ ...gemeinsam, fach_id: e.fachId as string, datum: e.fertigBis as string })
      .eq("id", id)
      .select("titel, fach_id, datum")
      .single();
    if (error) throw new Error("Speichern hat nicht geklappt.");
    await supabase
      .from("note")
      .update({ titel: data.titel, fach_id: data.fach_id, datum: berlinDatum(new Date(data.datum)) })
      .eq("pruefung_id", id)
      .is("wert", null);
  }

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

/** „Neu planen“: setzt nur den Bearbeitungszeitraum neu. */
export async function zeitraumSetzen(quelle: AufgabeQuelle, id: string, von: string, bis: string) {
  const supabase = await angemeldet();
  if (!QUELLEN.includes(quelle)) throw new Error("Unbekannte Art");
  const geprueft = zeitraumPruefen(von, bis);
  if (!geprueft.ok) throw new Error(geprueft.fehler);
  const { error } = await supabase.from(quelle).update({ bearbeitung_von: von, bearbeitung_bis: bis }).eq("id", id);
  if (error) throw new Error("Speichern hat nicht geklappt.");
  revalidatePath("/");
}
