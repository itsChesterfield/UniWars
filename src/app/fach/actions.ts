"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import type { TablesInsert } from "@/lib/supabase/types";

export type FachInput = {
  name: string;
  semester: string | null;
  farbe: string | null;
  ects: number | null;
  anwesenheitspflicht: boolean;
  max_fehltage: number | null;
  /** Vorlesungsmodus vor Vorlesungen anbieten (FEA-163). Fehlt der Wert, bleibt er unverändert bzw. an. */
  vorlesungsmodus_fragen?: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createFach(input: FachInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const payload: TablesInsert<"fach"> = {
    user_id: user.id,
    name: input.name,
    semester: input.semester,
    farbe: input.farbe,
    ects: input.ects,
    anwesenheitspflicht: input.anwesenheitspflicht,
    max_fehltage: input.anwesenheitspflicht ? input.max_fehltage : null,
    vorlesungsmodus_fragen: input.vorlesungsmodus_fragen !== false,
  };

  const { data, error } = await supabase
    .from("fach")
    .insert(payload)
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/");
  return data;
}

export async function updateFach(id: string, input: FachInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const { data, error } = await supabase
    .from("fach")
    .update({
      name: input.name,
      semester: input.semester,
      farbe: input.farbe,
      ects: input.ects,
      anwesenheitspflicht: input.anwesenheitspflicht,
      max_fehltage: input.anwesenheitspflicht ? input.max_fehltage : null,
      ...(typeof input.vorlesungsmodus_fragen === "boolean" ? { vorlesungsmodus_fragen: input.vorlesungsmodus_fragen } : {}),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function archiveFach(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("fach").update({ aktiv: false }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

export async function fehltageAendern(id: string, delta: number) {
  const supabase = await createClient();

  const { data: aktuell, error: leseFehler } = await supabase
    .from("fach")
    .select("fehltage_genutzt")
    .eq("id", id)
    .single();
  if (leseFehler) throw new Error(leseFehler.message);

  const neuerWert = Math.max(0, aktuell.fehltage_genutzt + delta);

  const { data, error } = await supabase
    .from("fach")
    .update({ fehltage_genutzt: neuerWert })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/");
  return data;
}

/** FEA-163 Paket 5: „Für dieses Fach nicht mehr fragen“ im Banner (und wieder einschalten). */
export async function vorlesungsmodusFragenSetzen(fachId: string, fragen: boolean): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  if (typeof fachId !== "string" || !UUID.test(fachId) || typeof fragen !== "boolean") return { ok: false };

  const { data, error } = await supabase
    .from("fach")
    .update({ vorlesungsmodus_fragen: fragen })
    .eq("id", fachId)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false };

  revalidatePath("/faecher");
  return { ok: true };
}
