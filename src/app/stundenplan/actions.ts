"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { passtZumWochentag, verschobeneZeit } from "@/lib/termin-status";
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

/** Prüft die Liste der Daten: Format, Anzahl, Wochentag des Eintrags. Doppelte fallen weg. */
function datenPruefen(daten: unknown, tag: Enums<"wochentag">): string[] | null {
  if (!Array.isArray(daten) || daten.length === 0 || daten.length > MAX_DATEN) return null;
  const ergebnis = new Set<string>();
  for (const wert of daten) {
    if (typeof wert !== "string" || !passtZumWochentag(wert, tag)) return null;
    ergebnis.add(wert);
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
    .select("id, tag, start_zeit, end_zeit, ort, besonderheit")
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

  // Einzeltage, die jetzt in beiden Eigenschaften der Reihe entsprechen und nicht verschoben sind, sind überflüssig.
  const { data: ausnahmen, error: ladeFehler } = await supabase
    .from("stundenplan_ausnahme")
    .select("id, ort, besonderheit, start_zeit")
    .eq("eintrag_id", eintrag.id);
  if (ladeFehler) return { ok: false, fehler: "Speichern hat nicht geklappt." };
  const ueberfluessig = (ausnahmen ?? [])
    .filter(
      (a) =>
        a.start_zeit === null &&
        (a.ort ?? reihe.ort) === reihe.ort &&
        (a.besonderheit ?? reihe.besonderheit) === reihe.besonderheit,
    )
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

const TAG_MS = 86_400_000;
/** Zieltag beim Verschieben: gültiges Datum höchstens 28 Tage vom Termin entfernt, sonst null */
function zielTagPruefen(ziel: unknown, datum: string): string | null {
  if (typeof ziel !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ziel)) return null;
  const a = Date.parse(`${ziel}T12:00:00Z`);
  const b = Date.parse(`${datum}T12:00:00Z`);
  if (Number.isNaN(a) || new Date(a).toISOString().slice(0, 10) !== ziel) return null;
  return Math.abs(a - b) <= 28 * TAG_MS ? ziel : null;
}

/**
 * Verschiebt einen einzelnen Termin auf eine andere Uhrzeit und wahlweise einen anderen Tag, die Dauer bleibt gleich.
 * `datum` ist der Termin in der Reihe. `start: null` nimmt die Verschiebung zurück.
 */
export async function terminVerschieben(input: {
  eintragId: string;
  datum: string;
  start: string | null;
  /** Tag, an dem der Termin stattfindet; nicht gesetzt oder gleich `datum`: am eigenen Tag */
  zielDatum?: string;
}): Promise<TerminErgebnis> {
  const { supabase, user, eintrag } = await eigenerEintrag(input?.eintragId);
  if (!eintrag) return { ok: false, fehler: "Termin nicht gefunden." };
  const daten = datenPruefen([input.datum], eintrag.tag);
  if (!daten) return { ok: false, fehler: "Das Datum passt nicht zum Termin." };
  const datum = daten[0];

  let zeit: { start: string; ende: string } | null = null;
  let zielDatum: string | null = null;
  if (input.start !== null) {
    if (typeof input.start !== "string") return { ok: false, fehler: "Ungültige Uhrzeit." };
    zeit = verschobeneZeit(eintrag.start_zeit, eintrag.end_zeit, input.start);
    if (!zeit) return { ok: false, fehler: "Diese Uhrzeit geht nicht." };
    if (input.zielDatum !== undefined) {
      zielDatum = zielTagPruefen(input.zielDatum, datum);
      if (!zielDatum) return { ok: false, fehler: "Dieser Tag geht nicht." };
      if (zielDatum === datum) zielDatum = null;
    }
    if (zeit.start === eintrag.start_zeit.slice(0, 5) && !zielDatum) zeit = null;
  }

  if (zeit) {
    const { error } = await supabase
      .from("stundenplan_ausnahme")
      .upsert(
        { user_id: user.id, eintrag_id: eintrag.id, datum, start_zeit: zeit.start, end_zeit: zeit.ende, datum_neu: zielDatum },
        { onConflict: "eintrag_id,datum" },
      );
    if (error) return { ok: false, fehler: "Verschieben hat nicht geklappt." };
  } else {
    const { data: vorhanden, error: ladeFehler } = await supabase
      .from("stundenplan_ausnahme")
      .select("id, ort, besonderheit")
      .eq("eintrag_id", eintrag.id)
      .eq("datum", datum)
      .maybeSingle();
    if (ladeFehler) return { ok: false, fehler: "Verschieben hat nicht geklappt." };
    if (vorhanden) {
      // Ohne Ort und Besonderheit bliebe ein leerer Einzeltag übrig: dann ganz entfernen.
      const { error } =
        vorhanden.ort === null && vorhanden.besonderheit === null
          ? await supabase.from("stundenplan_ausnahme").delete().eq("id", vorhanden.id)
          : await supabase
              .from("stundenplan_ausnahme")
              .update({ start_zeit: null, end_zeit: null, datum_neu: null })
              .eq("id", vorhanden.id);
      if (error) return { ok: false, fehler: "Verschieben hat nicht geklappt." };
    }
  }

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
