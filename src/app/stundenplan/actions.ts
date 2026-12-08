"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { berlinWochentag } from "@/lib/zeit";
import { Constants, type Enums, type Tables, type TablesInsert } from "@/lib/supabase/types";

export type StundenplanInput = {
  fach_id: string;
  tag: Enums<"wochentag">;
  start_zeit: string;
  end_zeit: string;
  raum: string | null;
  dozent: string | null;
  /** Nicht gesetzt: beim Anlegen der Standard-Ort aus den Einstellungen, beim Ändern bleibt der Ort. */
  ort?: Enums<"veranstaltung_ort">;
};

function istOrt(wert: unknown): wert is Enums<"veranstaltung_ort"> {
  return (Constants.public.Enums.veranstaltung_ort as readonly unknown[]).includes(wert);
}

function istBesonderheit(wert: unknown): wert is Enums<"termin_besonderheit"> {
  return (Constants.public.Enums.termin_besonderheit as readonly unknown[]).includes(wert);
}

export async function createStundenplanEintrag(input: StundenplanInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (input.ort !== undefined && !istOrt(input.ort)) throw new Error("Ungültiger Ort");

  let ort = input.ort;
  if (ort === undefined) {
    const { data: einstellung } = await supabase
      .from("settings")
      .select("standard_ort")
      .eq("user_id", user.id)
      .maybeSingle();
    ort = einstellung?.standard_ort ?? "PRAESENZ";
  }

  const payload: TablesInsert<"stundenplan_eintrag"> = {
    user_id: user.id,
    fach_id: input.fach_id,
    tag: input.tag,
    start_zeit: input.start_zeit,
    end_zeit: input.end_zeit,
    raum: input.raum,
    dozent: input.dozent,
    ort,
  };

  const { data, error } = await supabase
    .from("stundenplan_eintrag")
    .insert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message);

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function updateStundenplanEintrag(id: string, input: StundenplanInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (input.ort !== undefined && !istOrt(input.ort)) throw new Error("Ungültiger Ort");

  const { data: alt, error: altFehler } = await supabase
    .from("stundenplan_eintrag")
    .select("tag")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (altFehler) throw new Error(altFehler.message);
  if (!alt) throw new Error("Eintrag nicht gefunden");

  const { data, error } = await supabase
    .from("stundenplan_eintrag")
    .update({
      fach_id: input.fach_id,
      tag: input.tag,
      start_zeit: input.start_zeit,
      end_zeit: input.end_zeit,
      raum: input.raum,
      dozent: input.dozent,
      ...(input.ort !== undefined ? { ort: input.ort } : {}),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) throw new Error(error.message);

  // Neuer Wochentag: Die Einzeltage passen nicht mehr zur Reihe und fallen weg.
  if (alt.tag !== data.tag) {
    const { error: loeschFehler } = await supabase.from("stundenplan_ausnahme").delete().eq("eintrag_id", id);
    if (loeschFehler) throw new Error(loeschFehler.message);
  }

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
  return data;
}

export async function deleteStundenplanEintrag(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("stundenplan_eintrag").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}

// ---------------------------------------------------------------------------
// FEA-130: Status für Unterrichtsblöcke (Ort und Besonderheit)
// ---------------------------------------------------------------------------

export type TerminStatusInput = {
  eintragId: string;
  geltung: "einmalig" | "woechentlich" | "tage";
  /** JJJJ-MM-TT, leer bei "woechentlich". */
  daten: string[];
  /** Nicht gesetzt: nicht ändern. */
  ort?: Enums<"veranstaltung_ort">;
  /** Nicht gesetzt: nicht ändern. */
  besonderheit?: Enums<"termin_besonderheit">;
};

export type TerminErgebnis = { ok: true } | { ok: false; fehler: string };

const MAX_DATEN = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Gültiges Kalenderdatum JJJJ-MM-TT, sonst null. Liefert 12 Uhr UTC, damit der Tag in Berlin derselbe ist. */
function alsDatum(wert: unknown): Date | null {
  if (typeof wert !== "string") return null;
  const treffer = wert.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!treffer) return null;
  const [j, m, t] = treffer.slice(1).map(Number);
  const datum = new Date(Date.UTC(j, m - 1, t, 12));
  if (datum.getUTCFullYear() !== j || datum.getUTCMonth() !== m - 1 || datum.getUTCDate() !== t) return null;
  return datum;
}

/** Prüft die Liste der Daten: Format, Anzahl, Wochentag des Eintrags. Doppelte fallen weg. */
function datenPruefen(daten: unknown, tag: Enums<"wochentag">): string[] | null {
  if (!Array.isArray(daten) || daten.length === 0 || daten.length > MAX_DATEN) return null;
  const ergebnis = new Set<string>();
  for (const wert of daten) {
    const datum = alsDatum(wert);
    if (!datum || berlinWochentag(datum) !== tag) return null;
    ergebnis.add(wert as string);
  }
  return [...ergebnis];
}

async function eigenerEintrag(eintragId: unknown) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  if (typeof eintragId !== "string" || !UUID.test(eintragId)) return { supabase, user, eintrag: null };
  const { data: eintrag } = await supabase
    .from("stundenplan_eintrag")
    .select("id, tag, ort, besonderheit")
    .eq("id", eintragId)
    .eq("user_id", user.id)
    .maybeSingle();
  return { supabase, user, eintrag };
}

/** Setzt Ort und/oder Besonderheit: einmalig, für die ganze Reihe oder für bestimmte Tage. */
export async function terminStatusSetzen(input: TerminStatusInput): Promise<TerminErgebnis> {
  const { supabase, user, eintrag } = await eigenerEintrag(input?.eintragId);
  if (!eintrag) return { ok: false, fehler: "Termin nicht gefunden." };

  const { geltung, ort, besonderheit } = input;
  if (geltung !== "einmalig" && geltung !== "woechentlich" && geltung !== "tage") {
    return { ok: false, fehler: "Ungültige Geltung." };
  }
  if (ort !== undefined && !istOrt(ort)) return { ok: false, fehler: "Ungültiger Ort." };
  if (besonderheit !== undefined && !istBesonderheit(besonderheit)) {
    return { ok: false, fehler: "Ungültige Besonderheit." };
  }
  if (ort === undefined && besonderheit === undefined) return { ok: false, fehler: "Nichts zu ändern." };

  const reihe = { ort: eintrag.ort, besonderheit: eintrag.besonderheit };

  if (geltung === "woechentlich") {
    const aenderung = {
      ...(ort !== undefined ? { ort } : {}),
      ...(besonderheit !== undefined ? { besonderheit } : {}),
    };
    const { error } = await supabase.from("stundenplan_eintrag").update(aenderung).eq("id", eintrag.id);
    if (error) return { ok: false, fehler: "Speichern hat nicht geklappt." };
    Object.assign(reihe, aenderung);
  } else {
    const daten = datenPruefen(input.daten, eintrag.tag);
    if (!daten || (geltung === "einmalig" && daten.length !== 1)) {
      return { ok: false, fehler: "Mindestens ein Datum passt nicht zum Termin." };
    }
    const zeilen: TablesInsert<"stundenplan_ausnahme">[] = daten.map((datum) => ({
      user_id: user.id,
      eintrag_id: eintrag.id,
      datum,
      ...(ort !== undefined ? { ort } : {}),
      ...(besonderheit !== undefined ? { besonderheit } : {}),
    }));
    // Bei vorhandenem Einzeltag ändert der Upsert nur die übergebenen Spalten.
    const { error } = await supabase
      .from("stundenplan_ausnahme")
      .upsert(zeilen, { onConflict: "eintrag_id,datum" });
    if (error) return { ok: false, fehler: "Speichern hat nicht geklappt." };
  }

  // Einzeltage, die jetzt in beiden Eigenschaften der Reihe entsprechen, sind überflüssig.
  const { data: ausnahmen, error: ladeFehler } = await supabase
    .from("stundenplan_ausnahme")
    .select("id, ort, besonderheit")
    .eq("eintrag_id", eintrag.id);
  if (ladeFehler) return { ok: false, fehler: "Speichern hat nicht geklappt." };
  const ueberfluessig = (ausnahmen ?? [])
    .filter((a) => (a.ort ?? reihe.ort) === reihe.ort && (a.besonderheit ?? reihe.besonderheit) === reihe.besonderheit)
    .map((a) => a.id);
  if (ueberfluessig.length > 0) {
    const { error } = await supabase.from("stundenplan_ausnahme").delete().in("id", ueberfluessig);
    if (error) return { ok: false, fehler: "Speichern hat nicht geklappt." };
  }

  revalidatePath("/");
  return { ok: true };
}

/** Entfernt die Einzeltage dieser Daten: Dort gilt wieder die Reihe. */
export async function terminZuruecksetzen(input: { eintragId: string; daten: string[] }): Promise<TerminErgebnis> {
  const { supabase, eintrag } = await eigenerEintrag(input?.eintragId);
  if (!eintrag) return { ok: false, fehler: "Termin nicht gefunden." };
  const daten = datenPruefen(input.daten, eintrag.tag);
  if (!daten) return { ok: false, fehler: "Mindestens ein Datum passt nicht zum Termin." };

  const { error } = await supabase
    .from("stundenplan_ausnahme")
    .delete()
    .eq("eintrag_id", eintrag.id)
    .in("datum", daten);
  if (error) return { ok: false, fehler: "Zurücksetzen hat nicht geklappt." };

  revalidatePath("/");
  return { ok: true };
}

export type TerminVerwaltung = {
  faecher: Pick<Tables<"fach">, "id" | "name">[];
  eintraege: Tables<"stundenplan_eintrag">[];
  ausnahmen: Tables<"stundenplan_ausnahme">[];
};

/** Daten für den Status-Dialog: Fächer, Stundenplan-Einträge und Einzeltage des Nutzers. */
export async function terminVerwaltungLaden(): Promise<TerminVerwaltung> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");

  const [faecher, eintraege, ausnahmen] = await Promise.all([
    supabase.from("fach").select("id, name").eq("user_id", user.id).order("name"),
    supabase
      .from("stundenplan_eintrag")
      .select("*")
      .eq("user_id", user.id)
      .order("tag")
      .order("start_zeit"),
    supabase.from("stundenplan_ausnahme").select("*").eq("user_id", user.id).order("datum"),
  ]);
  if (faecher.error || eintraege.error || ausnahmen.error) throw new Error("Laden hat nicht geklappt.");

  return { faecher: faecher.data, eintraege: eintraege.data, ausnahmen: ausnahmen.data };
}
