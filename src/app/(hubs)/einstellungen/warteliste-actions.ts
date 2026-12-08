"use server";

import { revalidatePath } from "next/cache";
import { adminZugriff } from "@/lib/admin-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Schaltet einen Wartelisten-Eintrag frei. Die Datenbank prüft zusätzlich selbst, ob der Aufrufer Admin ist. */
export async function wartelisteFreischalten(id: string): Promise<{ ok: boolean }> {
  const supabase = await adminZugriff();
  if (!supabase) return { ok: false };
  if (typeof id !== "string" || !UUID.test(id)) return { ok: false };

  const { error } = await supabase.rpc("warteliste_freischalten", { p_id: id });
  if (error) console.error("Freischalten fehlgeschlagen", error.code);
  revalidatePath("/einstellungen/warteliste");
  return { ok: !error };
}
