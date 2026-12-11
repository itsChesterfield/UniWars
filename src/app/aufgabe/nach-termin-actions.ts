"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { berlinDatum } from "@/lib/zeit";
import { toggleDeadlineErledigt } from "@/app/deadline/actions";

export type NachTerminAntwort = { art: "ja" } | { art: "nein" } | { art: "fuenf" } | { art: "verschieben"; neuerTermin: string };

/**
 * „Nach dem Termin“ (Paket 6, Konzept 7.4). Jede Antwort merkt sich den Termin, zu dem gefragt wurde
 * (`nachgefragt_fuer`), so fragt die App genau einmal pro Termin; ein verschobener Termin fragt neu.
 * ja: Abgabe erledigt (Prüfung: nur gemerkt, das Ergebnis kommt mit der Note);
 * nein: nur gemerkt (Schließen ohne Antwort); fuenf: leere Note als 5,0, Abgabe erledigt, Prüfung nicht bestanden;
 * verschieben: neuer Termin, die leere Note zieht mit.
 */
export async function nachTerminAntworten(quelle: "deadline" | "pruefung", id: string, antwort: NachTerminAntwort) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (quelle !== "deadline" && quelle !== "pruefung") throw new Error("Unbekannte Art");

  const zeile =
    quelle === "deadline"
      ? (await supabase.from("deadline").select("faellig_am").eq("id", id).single()).data?.faellig_am
      : (await supabase.from("pruefung").select("datum").eq("id", id).single()).data?.datum;
  if (!zeile) throw new Error("Nicht gefunden.");

  if (antwort.art === "verschieben") {
    const neu = new Date(antwort.neuerTermin);
    if (Number.isNaN(neu.getTime())) throw new Error("Bitte gib einen neuen Termin an.");
    const iso = neu.toISOString();
    const { error } =
      quelle === "deadline"
        ? await supabase.from("deadline").update({ faellig_am: iso, nachgefragt_fuer: zeile }).eq("id", id)
        : await supabase.from("pruefung").update({ datum: iso, nachgefragt_fuer: zeile }).eq("id", id);
    if (error) throw new Error("Verschieben hat nicht geklappt.");
    await supabase
      .from("note")
      .update({ datum: berlinDatum(neu) })
      .eq(quelle === "deadline" ? "deadline_id" : "pruefung_id", id)
      .is("wert", null);
    revalidatePath("/");
    await kalenderAbgleichAnstossen(supabase);
    return;
  }

  const { error } =
    quelle === "deadline"
      ? await supabase.from("deadline").update({ nachgefragt_fuer: zeile }).eq("id", id)
      : await supabase.from("pruefung").update({ nachgefragt_fuer: zeile }).eq("id", id);
  if (error) throw new Error("Speichern hat nicht geklappt.");

  if (antwort.art === "fuenf") {
    const { data: note } = await supabase
      .from("note")
      .update({ wert: 5, bestanden: false })
      .eq(quelle === "deadline" ? "deadline_id" : "pruefung_id", id)
      .is("wert", null)
      .select("id")
      .maybeSingle();
    if (!note) throw new Error("Zu diesem Termin gibt es keine offene Note.");
    if (quelle === "pruefung") await supabase.from("pruefung").update({ status: "NICHT_BESTANDEN" }).eq("id", id);
  }
  if (quelle === "deadline" && (antwort.art === "ja" || antwort.art === "fuenf")) await toggleDeadlineErledigt(id, true);
  revalidatePath("/");
}
