"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import type { Enums, TablesInsert } from "@/lib/supabase/types";
import { naechsteTermine, regelLesen } from "@/lib/wiederholung";

export type TodoInput = {
  titel: string;
  fach_id: string | null;
  prioritaet: Enums<"prioritaet">;
  /** Gesetzt, wenn dies ein Unterpunkt eines anderen Todos ist. */
  parentId?: string | null;
};

export async function createTodo(input: TodoInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const payload: TablesInsert<"todo"> = {
    user_id: user.id,
    fach_id: input.fach_id,
    titel: input.titel,
    prioritaet: input.prioritaet,
    parent_id: input.parentId ?? null,
  };

  const { data, error } = await supabase.from("todo").insert(payload).select().single();
  if (error) throw new Error(error.message);

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export type UnterpunktEintrag = {
  titel: string;
  faelligAm?: string;
  zugewiesenAn?: string;
};

export async function createUnterpunkte(
  parentId: string,
  fachId: string | null,
  eintraege: UnterpunktEintrag[],
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const payload: TablesInsert<"todo">[] = eintraege.map((e) => ({
    user_id: user.id,
    fach_id: fachId,
    titel: e.titel,
    prioritaet: "MITTEL",
    parent_id: parentId,
    faellig_am: e.faelligAm ?? null,
    zugewiesen_an: e.zugewiesenAn ?? null,
  }));

  const { data, error } = await supabase.from("todo").insert(payload).select();
  if (error) throw new Error(error.message);

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function setzeUnterpunktZuweisung(
  todoId: string,
  zugewiesenAn: string | null,
  faelligAm: string | null,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("todo")
    .update({ zugewiesen_an: zugewiesenAn, faellig_am: faelligAm })
    .eq("id", todoId);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

export async function updateTodo(id: string, input: TodoInput) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("todo")
    .update({ fach_id: input.fach_id, titel: input.titel, prioritaet: input.prioritaet })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function toggleTodoErledigt(id: string, erledigt: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  const { data, error } = await supabase.from("todo").update({ erledigt }).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  // Wiederkehrend (Paket 4): beim Erledigen die nächste anlegen; die Regel wandert mit, damit erneutes Abhaken nichts verdoppelt
  const regel = erledigt ? regelLesen(data.wiederhol_regel) : null;
  if (regel) {
    const t = naechsteTermine(data, regel);
    const { error: fehlerNeu } = await supabase.from("todo").insert({
      user_id: user.id,
      titel: data.titel,
      fach_id: data.fach_id,
      prioritaet: data.prioritaet,
      parent_id: data.parent_id,
      zeitschaetzung_min: data.zeitschaetzung_min,
      wiederhol_regel: data.wiederhol_regel,
      ...t,
    });
    if (!fehlerNeu) await supabase.from("todo").update({ wiederhol_regel: null }).eq("id", id);
  }
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

export async function deleteTodo(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("todo").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

/** Einplanen im Hub: setzt nur die Fälligkeit (Uhrzeit in der freien Lücke); Rückgängig gibt den alten Wert zurück */
export async function todoEinplanen(id: string, faelligAm: string | null) {
  const supabase = await createClient();
  const { error } = await supabase.from("todo").update({ faellig_am: faelligAm }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}
