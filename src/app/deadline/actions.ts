"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import type { Enums, TablesInsert } from "@/lib/supabase/types";
import { naechsteTermine, regelLesen } from "@/lib/wiederholung";
import { abgabeNoteAbgleichen, gewichtungPruefen, istHauptabgabe } from "@/lib/abgabe-note";

export type DeadlineInput = {
  titel: string;
  fach_id: string | null;
  faellig_am: string;
  typ: Enums<"deadline_typ">;
  kategorie: Enums<"deadline_kategorie">;
  /** ISO-Datum: wenn gesetzt, wöchentliche Einzel-Instanzen bis einschließlich diesem Datum anlegen. */
  wiederholenBisDatum?: string | null;
  /** Gesetzt, wenn dies eine Unteraufgabe eines Todos, einer Prüfung oder einer anderen Deadline ist. */
  todoId?: string | null;
  pruefungId?: string | null;
  parentDeadlineId?: string | null;
  zugewiesenAn?: string | null;
  dauerMinuten?: number | null;
  /** Abgabe: Gewichtung der Note in Prozent; 0 oder leer heißt „zählt nicht zur Note“ (Paket 5). */
  gewichtung?: number | null;
};

function woechentlicheTermine(start: string, bisDatum: string): string[] {
  const termine: string[] = [start];
  const startDatum = new Date(start);
  const ende = new Date(bisDatum);
  ende.setHours(23, 59, 59, 999);

  let naechster = new Date(startDatum);
  naechster.setDate(naechster.getDate() + 7);

  while (naechster <= ende) {
    termine.push(naechster.toISOString());
    naechster = new Date(naechster);
    naechster.setDate(naechster.getDate() + 7);
  }

  return termine;
}

export async function createDeadline(input: DeadlineInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const hauptabgabe = istHauptabgabe({ typ: input.typ, todo_id: input.todoId, pruefung_id: input.pruefungId, parent_deadline_id: input.parentDeadlineId });
  if (hauptabgabe && !input.fach_id) throw new Error("Eine Abgabe braucht ein Fach.");
  gewichtungPruefen(input.gewichtung);

  const termine = input.wiederholenBisDatum
    ? woechentlicheTermine(input.faellig_am, input.wiederholenBisDatum)
    : [input.faellig_am];

  const wiederhol_regel = input.wiederholenBisDatum
    ? `woechentlich_bis_${input.wiederholenBisDatum}`
    : null;

  const payload: TablesInsert<"deadline">[] = termine.map((faellig_am) => ({
    user_id: user.id,
    fach_id: input.fach_id,
    titel: input.titel,
    faellig_am,
    typ: input.typ,
    kategorie: input.kategorie,
    wiederhol_regel,
    todo_id: input.todoId ?? null,
    pruefung_id: input.pruefungId ?? null,
    parent_deadline_id: input.parentDeadlineId ?? null,
    zugewiesen_an: input.zugewiesenAn ?? null,
    dauer_minuten: input.dauerMinuten ?? null,
  }));

  const { data, error } = await supabase.from("deadline").insert(payload).select();
  if (error) throw new Error(error.message);
  if (hauptabgabe && input.gewichtung) {
    for (const d of data) await abgabeNoteAbgleichen(supabase, user.id, d, input.gewichtung);
  }

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function updateDeadline(id: string, input: DeadlineInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  gewichtungPruefen(input.gewichtung);
  const { data, error } = await supabase
    .from("deadline")
    .update({
      fach_id: input.fach_id,
      titel: input.titel,
      faellig_am: input.faellig_am,
      typ: input.typ,
      kategorie: input.kategorie,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  if (istHauptabgabe(data)) await abgabeNoteAbgleichen(supabase, user.id, data, input.gewichtung);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function toggleDeadlineErledigt(id: string, erledigt: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  const { data, error } = await supabase.from("deadline").update({ erledigt }).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  // Wiederkehrend (Paket 4): beim Erledigen die nächste anlegen; die Regel wandert mit, damit erneutes Abhaken nichts verdoppelt
  const regel = erledigt ? regelLesen(data.wiederhol_regel) : null;
  if (regel) {
    const t = naechsteTermine(data, regel);
    const { data: neu, error: fehlerNeu } = await supabase
      .from("deadline")
      .insert({
        user_id: user.id,
        titel: data.titel,
        fach_id: data.fach_id,
        typ: data.typ,
        kategorie: data.kategorie,
        prioritaet: data.prioritaet,
        zeitschaetzung_min: data.zeitschaetzung_min,
        dauer_minuten: data.dauer_minuten,
        todo_id: data.todo_id,
        pruefung_id: data.pruefung_id,
        parent_deadline_id: data.parent_deadline_id,
        wiederhol_regel: data.wiederhol_regel,
        ...t,
        faellig_am: t.faellig_am ?? data.faellig_am,
      })
      .select()
      .single();
    if (!fehlerNeu) {
      await supabase.from("deadline").update({ wiederhol_regel: null }).eq("id", id);
      // Die nächste Abgabe bekommt wieder eine leere Note mit derselben Gewichtung (Paket 5)
      if (istHauptabgabe(neu)) {
        const { data: note } = await supabase.from("note").select("gewicht").eq("deadline_id", id).maybeSingle();
        if (note) await abgabeNoteAbgleichen(supabase, user.id, neu, note.gewicht);
      }
    }
  }
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

export async function deleteDeadline(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  // Leere Note gehört nur zur Abgabe, mit löschen; eine eingetragene bleibt (die Verknüpfung fällt weg)
  await supabase.from("note").delete().eq("deadline_id", id).is("wert", null);
  const { error } = await supabase.from("deadline").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}
