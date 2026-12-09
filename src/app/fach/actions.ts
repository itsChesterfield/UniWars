"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import type { TablesInsert } from "@/lib/supabase/types";
import { fehltage, korrekturNachAenderung, terminVorbei } from "@/lib/anwesenheit";
import { passtZumWochentag, wirksameZeit, wirksamerStatus } from "@/lib/termin-status";
import { fachSemester, istKennung, naechstesSemester, semesterFuerNeuesFach } from "@/lib/semester";
import { hochschuleArtLand } from "@/lib/semester-server";
import { berlinDatum } from "@/lib/zeit";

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

  const { art, land } = await hochschuleArtLand(supabase);
  const payload: TablesInsert<"fach"> = {
    user_id: user.id,
    name: input.name,
    semester: input.semester,
    farbe: input.farbe,
    ects: input.ects,
    anwesenheitspflicht: input.anwesenheitspflicht,
    max_fehltage: input.anwesenheitspflicht ? input.max_fehltage : null,
    vorlesungsmodus_fragen: input.vorlesungsmodus_fragen !== false,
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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (typeof id !== "string" || !UUID.test(id)) throw new Error("Archivieren hat nicht geklappt.");
  const { error } = await supabase.from("fach").update({ aktiv: false }).eq("id", id).eq("user_id", user.id);
  if (error) throw new Error("Archivieren hat nicht geklappt.");
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

// ---------------------------------------------------------------------------
// FEA-163 Paket 2: Anwesenheit pro Vorlesung, gekoppelt an den Fehltage-Zähler.
// fehltage_genutzt = erfasste Fehltermine + fehltage_korrektur (nie unter 0).
// ---------------------------------------------------------------------------

type Client = Awaited<ReturnType<typeof createClient>>;

export type AnwesenheitErgebnis = { ok: true; fehltage: number } | { ok: false; fehler: string };

const SPEICHERN_FEHLER = "Speichern hat nicht geklappt.";

/** Erfasste Fehltermine („nicht da“) aller Stundenplan-Einträge eines Fachs. */
async function erfassteFehltermine(supabase: Client, fachId: string): Promise<{ da: boolean }[] | null> {
  const { data: eintraege, error } = await supabase.from("stundenplan_eintrag").select("id").eq("fach_id", fachId);
  if (error) return null;
  const ids = (eintraege ?? []).map((e) => e.id);
  if (ids.length === 0) return [];
  const { data, error: fehler } = await supabase.from("anwesenheit").select("da").in("eintrag_id", ids).eq("da", false);
  return fehler ? null : (data ?? []);
}

/** Schreibt den Zähler des Fachs neu aus Erfassung und Korrektur. */
async function fehltageNeuBerechnen(supabase: Client, userId: string, fachId: string) {
  const { data: fach } = await supabase
    .from("fach")
    .select("fehltage_korrektur")
    .eq("id", fachId)
    .eq("user_id", userId)
    .maybeSingle();
  const fehl = await erfassteFehltermine(supabase, fachId);
  if (!fach || !fehl) return null;
  const { data } = await supabase
    .from("fach")
    .update({ fehltage_genutzt: fehltage(fehl, fach.fehltage_korrektur) })
    .eq("id", fachId)
    .select()
    .single();
  return data;
}

/** Lädt den eigenen Stundenplan-Eintrag und prüft das Datum gegen seinen Wochentag. */
async function eintragZumDatum(eintragId: unknown, datum: unknown) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (typeof eintragId !== "string" || !UUID.test(eintragId) || typeof datum !== "string") {
    return { supabase, user, eintrag: null };
  }
  const { data: eintrag } = await supabase
    .from("stundenplan_eintrag")
    .select("id, fach_id, tag, start_zeit, end_zeit, ort, besonderheit")
    .eq("id", eintragId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!eintrag || !passtZumWochentag(datum, eintrag.tag)) return { supabase, user, eintrag: null };
  return { supabase, user, eintrag };
}

/** „Da“ oder „nicht da“ für einen vergangenen Termin. Ausfälle werden nicht erfasst. */
export async function anwesenheitSetzen(eintragId: string, datum: string, da: boolean): Promise<AnwesenheitErgebnis> {
  const { supabase, user, eintrag } = await eintragZumDatum(eintragId, datum);
  if (!eintrag) return { ok: false, fehler: "Termin nicht gefunden." };
  if (typeof da !== "boolean") return { ok: false, fehler: "Ungültige Angabe." };
  const { data: ausnahmen } = await supabase
    .from("stundenplan_ausnahme")
    .select("eintrag_id, datum, ort, besonderheit, start_zeit, end_zeit")
    .eq("eintrag_id", eintrag.id)
    .eq("datum", datum);
  if (!terminVorbei(datum, wirksameZeit(eintrag, ausnahmen ?? [], datum).ende, new Date())) {
    return { ok: false, fehler: "Der Termin ist noch nicht vorbei." };
  }
  if (wirksamerStatus(eintrag, ausnahmen ?? [], datum).besonderheit === "AUSFALL") {
    return { ok: false, fehler: "Der Termin ist ausgefallen." };
  }

  const { error } = await supabase
    .from("anwesenheit")
    .upsert({ user_id: user.id, eintrag_id: eintrag.id, datum, da }, { onConflict: "eintrag_id,datum" });
  if (error) return { ok: false, fehler: SPEICHERN_FEHLER };

  const fach = await fehltageNeuBerechnen(supabase, user.id, eintrag.fach_id);
  if (!fach) return { ok: false, fehler: SPEICHERN_FEHLER };
  revalidatePath("/");
  return { ok: true, fehltage: fach.fehltage_genutzt };
}

/** Entfernt die Erfassung eines Termins, er gilt danach wieder als offen. */
export async function anwesenheitEntfernen(eintragId: string, datum: string): Promise<AnwesenheitErgebnis> {
  const { supabase, user, eintrag } = await eintragZumDatum(eintragId, datum);
  if (!eintrag) return { ok: false, fehler: "Termin nicht gefunden." };

  const { error } = await supabase
    .from("anwesenheit")
    .delete()
    .eq("eintrag_id", eintrag.id)
    .eq("datum", datum)
    .eq("user_id", user.id);
  if (error) return { ok: false, fehler: SPEICHERN_FEHLER };

  const fach = await fehltageNeuBerechnen(supabase, user.id, eintrag.fach_id);
  if (!fach) return { ok: false, fehler: SPEICHERN_FEHLER };
  revalidatePath("/");
  return { ok: true, fehltage: fach.fehltage_genutzt };
}

/** +/− im Fortschritt: ändert die Korrektur, die erfassten Termine bleiben unberührt. */
export async function fehltageAendern(id: string, delta: number) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (typeof id !== "string" || !UUID.test(id) || !Number.isInteger(delta) || Math.abs(delta) > 100) {
    throw new Error("Ungültige Angabe.");
  }

  const { data: aktuell } = await supabase
    .from("fach")
    .select("fehltage_korrektur")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  const fehl = await erfassteFehltermine(supabase, id);
  if (!aktuell || !fehl) throw new Error(SPEICHERN_FEHLER);

  const korrektur = korrekturNachAenderung(fehltage(fehl, aktuell.fehltage_korrektur), delta, fehl.length);

  const { data, error } = await supabase
    .from("fach")
    .update({ fehltage_korrektur: korrektur, fehltage_genutzt: fehltage(fehl, korrektur) })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(SPEICHERN_FEHLER);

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

  revalidatePath("/", "layout");
  return { ok: true };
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

export type FachUnterlagen = {
  pdfs: { id: string; name: string }[];
  notizen: { id: string; titel: string }[];
};

/** FEA-163 Paket 9: die neuesten PDFs und Notizen eines Fachs, für das Termin-Panel. */
export async function fachUnterlagen(fachId: string): Promise<FachUnterlagen | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  if (typeof fachId !== "string" || !UUID.test(fachId)) return null;

  const [pdfs, notizen] = await Promise.all([
    supabase
      .from("datei")
      .select("id, name")
      .eq("user_id", user.id)
      .eq("fach_id", fachId)
      .eq("mime_typ", "application/pdf")
      .order("geaendert_am", { ascending: false })
      .limit(3),
    supabase
      .from("notiz")
      .select("id, titel")
      .eq("user_id", user.id)
      .eq("fach_id", fachId)
      .order("geaendert_am", { ascending: false })
      .limit(3),
  ]);
  if (pdfs.error || notizen.error) return null;
  return { pdfs: pdfs.data, notizen: notizen.data };
}
