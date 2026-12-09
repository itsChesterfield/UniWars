"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import type { TablesInsert } from "@/lib/supabase/types";
import { fachSemester, istKennung, naechstesSemester, semesterFuerNeuesFach } from "@/lib/semester";
import { hochschuleArtLand } from "@/lib/semester-server";
import { berlinDatum } from "@/lib/zeit";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FachInput = {
  name: string;
  semester: string | null;
  farbe: string | null;
  ects: number | null;
  anwesenheitspflicht: boolean;
  max_fehltage: number | null;
};

export async function createFach(input: FachInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const { art, land } = await hochschuleArtLand(supabase);
  const payload: TablesInsert<"fach"> = {
    user_id: user.id,
    name: input.name,
    semester: input.semester,
    farbe: input.farbe,
    ects: input.ects,
    anwesenheitspflicht: input.anwesenheitspflicht,
    max_fehltage: input.anwesenheitspflicht ? input.max_fehltage : null,
    // FEA-163 Paket 7: zu welchem Semester das Fach gehört (für Archivieren und Zurückholen)
    semester_kennung: semesterFuerNeuesFach(berlinDatum(), art, land),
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

  const { data, error } = await supabase
    .from("fach")
    .update({
      name: input.name,
      semester: input.semester,
      farbe: input.farbe,
      ects: input.ects,
      anwesenheitspflicht: input.anwesenheitspflicht,
      max_fehltage: input.anwesenheitspflicht ? input.max_fehltage : null,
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

export type ArchivErgebnis = { ok: true; anzahl: number } | { ok: false };

/**
 * FEA-163 Paket 7: alle aktiven Fächer eines Semesters archivieren. Fächer in `weiter` laufen im nächsten
 * Semester weiter (Kennung rückt vor). Die Archivierten behalten ihr Semester fest gespeichert.
 */
export async function semesterArchivieren(kennung: string, weiter: string[] = []): Promise<ArchivErgebnis> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  if (!istKennung(kennung) || !Array.isArray(weiter) || weiter.length > 200 || !weiter.every((id) => typeof id === "string" && UUID.test(id))) {
    return { ok: false };
  }

  const { art, land } = await hochschuleArtLand(supabase);
  const { data: aktive, error } = await supabase.from("fach").select("id, erstellt_am, semester_kennung").eq("user_id", user.id).eq("aktiv", true);
  if (error) return { ok: false };
  const imSemester = (aktive ?? []).filter((f) => fachSemester(f, art, land) === kennung).map((f) => f.id);
  const laeuftWeiter = imSemester.filter((id) => weiter.includes(id));
  const archivieren = imSemester.filter((id) => !weiter.includes(id));

  if (laeuftWeiter.length) {
    const { error: e } = await supabase.from("fach").update({ semester_kennung: naechstesSemester(kennung) }).in("id", laeuftWeiter).eq("user_id", user.id);
    if (e) return { ok: false };
  }
  if (archivieren.length) {
    const { error: e } = await supabase.from("fach").update({ aktiv: false, semester_kennung: kennung }).in("id", archivieren).eq("user_id", user.id);
    if (e) return { ok: false };
  }

  revalidatePath("/", "layout");
  await kalenderAbgleichAnstossen(supabase);
  return { ok: true, anzahl: archivieren.length };
}

/** FEA-163 Paket 7: alle archivierten Fächer eines Semesters wieder aktiv machen. */
export async function semesterZurueckholen(kennung: string): Promise<ArchivErgebnis> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  if (!istKennung(kennung)) return { ok: false };

  const { art, land } = await hochschuleArtLand(supabase);
  const { data: archiviert, error } = await supabase.from("fach").select("id, erstellt_am, semester_kennung").eq("user_id", user.id).eq("aktiv", false);
  if (error) return { ok: false };
  const ids = (archiviert ?? []).filter((f) => fachSemester(f, art, land) === kennung).map((f) => f.id);
  if (ids.length) {
    const { error: e } = await supabase.from("fach").update({ aktiv: true }).in("id", ids).eq("user_id", user.id);
    if (e) return { ok: false };
  }

  revalidatePath("/", "layout");
  await kalenderAbgleichAnstossen(supabase);
  return { ok: true, anzahl: ids.length };
}
