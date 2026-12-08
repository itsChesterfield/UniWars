import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Admin-Prüfung über public.admins (Funktion ist_admin). Pro Request zwischengespeichert, nie darüber hinaus.
 * Gibt den Client des angemeldeten Admins zurück, sonst null.
 */
export const adminZugriff = cache(async () => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data, error } = await supabase.rpc("ist_admin");
  return !error && data === true ? supabase : null;
});

export async function istAdmin(): Promise<boolean> {
  return (await adminZugriff()) !== null;
}
