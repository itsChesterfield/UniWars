"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function angemeldet() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return supabase;
}

export async function markiereBenachrichtigungGelesen(id: string) {
  const supabase = await angemeldet();
  const { error } = await supabase.from("benachrichtigung").update({ gelesen: true }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
}

/** Inbox geöffnet (Paket 6): die Inbox-Erinnerungen gelten als gelesen, der Punkt an „Aufgaben“ verschwindet. */
export async function inboxErinnerungenGelesen() {
  const supabase = await angemeldet();
  const { error } = await supabase.from("benachrichtigung").update({ gelesen: true }).like("anlass", "inbox-%").eq("gelesen", false);
  if (error) throw new Error(error.message);
  revalidatePath("/");
}
