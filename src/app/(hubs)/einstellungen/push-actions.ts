"use server";

import { createClient } from "@/lib/supabase/server";
import { aboLesen, geraetName } from "@/lib/push";

type Antwort = { ok: true } | { ok: false; fehler: string };

/** FEA-163: Abo dieses Geräts speichern (Schalter „Erinnerung vor Vorlesungen“ an) */
export async function pushAboSpeichern(abo: unknown, userAgent: string): Promise<Antwort> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, fehler: "Bitte melde dich erneut an." };
  const gelesen = aboLesen(abo);
  if (!gelesen) return { ok: false, fehler: "Dieser Browser hat kein gültiges Abo geliefert." };
  const { error } = await supabase.rpc("push_abo_speichern", {
    p_endpoint: gelesen.endpoint,
    p_p256dh: gelesen.p256dh,
    p_auth: gelesen.auth,
    p_geraet: geraetName(typeof userAgent === "string" ? userAgent.slice(0, 500) : ""),
  });
  if (error) return { ok: false, fehler: "Die Erinnerung konnte nicht eingeschaltet werden." };
  return { ok: true };
}

/** Abo dieses Geräts löschen (Schalter aus). Andere Geräte bleiben angemeldet. */
export async function pushAboLoeschen(endpoint: unknown): Promise<Antwort> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, fehler: "Bitte melde dich erneut an." };
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 1000) {
    return { ok: false, fehler: "Unbekanntes Gerät." };
  }
  const { error } = await supabase.from("push_abo").delete().eq("endpoint", endpoint).eq("user_id", user.id);
  if (error) return { ok: false, fehler: "Die Erinnerung konnte nicht ausgeschaltet werden." };
  return { ok: true };
}

/** Gehört das Abo dieses Browsers dem angemeldeten Konto? (Ein anderes Konto auf demselben Browser sieht den Schalter aus.) */
export async function pushAboGehoertMir(endpoint: unknown): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 1000) return false;
  const { data } = await supabase.from("push_abo").select("id").eq("endpoint", endpoint).eq("user_id", user.id).maybeSingle();
  return Boolean(data);
}
