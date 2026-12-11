"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { berlinDatum } from "@/lib/zeit";
import type { AufgabeQuelle } from "@/lib/aufgabe";
import { aufgabeEingabePruefen, zeitraumPruefen, type AufgabeEingabe } from "@/lib/aufgabe-eingabe";
import { abgabeNoteAbgleichen, istHauptabgabe } from "@/lib/abgabe-note";

const QUELLEN: readonly AufgabeQuelle[] = ["todo", "deadline", "pruefung"];

async function angemeldet() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return { supabase, userId: user.id };
}

/**
 * Speichert die Felder des gemeinsamen Typs „Aufgabe“ in der passenden Tabelle (Paket 3).
 * Wer die Zeile ändern darf, entscheidet RLS. Eine leere Note der Prüfung zieht mit.
 */
export async function aufgabeSpeichern(quelle: AufgabeQuelle, id: string, eingabe: AufgabeEingabe) {
  const { supabase, userId } = await angemeldet();
  if (!QUELLEN.includes(quelle)) throw new Error("Unbekannte Art");
  let abgabe = false;
  if (quelle === "deadline") {
    const { data: alt } = await supabase.from("deadline").select("typ, todo_id, pruefung_id, parent_deadline_id").eq("id", id).maybeSingle();
    abgabe = alt ? istHauptabgabe(alt) : false;
  }
  const geprueft = aufgabeEingabePruefen(quelle, eingabe, { abgabe });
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
    const { data, error } = await supabase
      .from("deadline")
      .update({ ...gemeinsam, faellig_am: e.fertigBis as string, wiederhol_regel: e.wiederholRegel ?? null })
      .eq("id", id)
      .select("id, titel, fach_id, faellig_am")
      .single();
    if (error) throw new Error("Speichern hat nicht geklappt.");
    if (abgabe) await abgabeNoteAbgleichen(supabase, userId, data, e.gewichtung);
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
    if (e.gewichtung) await supabase.from("note").update({ gewicht: e.gewichtung }).eq("pruefung_id", id);
  }

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

/** „Neu planen“: setzt nur den Bearbeitungszeitraum neu. */
export async function zeitraumSetzen(quelle: AufgabeQuelle, id: string, von: string, bis: string) {
  const { supabase } = await angemeldet();
  if (!QUELLEN.includes(quelle)) throw new Error("Unbekannte Art");
  const geprueft = zeitraumPruefen(von, bis);
  if (!geprueft.ok) throw new Error(geprueft.fehler);
  const { error } = await supabase.from(quelle).update({ bearbeitung_von: von, bearbeitung_bis: bis }).eq("id", id);
  if (error) throw new Error("Speichern hat nicht geklappt.");
  revalidatePath("/");
}
