"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function logout() {
  const supabase = await createClient({ zugangPruefen: false });
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

/** Automatisch nach Inaktivität abgemeldet */
export async function inaktivAbmelden() {
  const supabase = await createClient({ zugangPruefen: false });
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login?grund=inaktiv");
}
