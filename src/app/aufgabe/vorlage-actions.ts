"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { kalenderAbgleichAnstossen } from "@/lib/kalender/anstossen";
import { berlinDatum } from "@/lib/zeit";
import { vorlageAusZeile, vorlagePruefen, type Vorlage, type VorlageEingabe } from "@/lib/vorlage";

async function angemeldet() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return { supabase, user };
}

const FELDER = "id, name, titel, art, zeitschaetzung_min, unteraufgaben";

function fehlerText(code: string | undefined) {
  return code === "23505" ? "Eine Vorlage mit diesem Namen gibt es schon." : "Speichern hat nicht geklappt.";
}

export async function vorlagenLaden(): Promise<Vorlage[]> {
  const { supabase } = await angemeldet();
  const { data, error } = await supabase.from("aufgabe_vorlage").select(FELDER).order("name");
  if (error) throw new Error("Vorlagen konnten nicht geladen werden.");
  return (data ?? []).map(vorlageAusZeile);
}

export async function vorlageAnlegen(eingabe: VorlageEingabe): Promise<Vorlage> {
  const { supabase, user } = await angemeldet();
  const geprueft = vorlagePruefen(eingabe);
  if (!geprueft.ok) throw new Error(geprueft.fehler);
  const e = geprueft.wert;
  const { data, error } = await supabase
    .from("aufgabe_vorlage")
    .insert({ user_id: user.id, name: e.name, titel: e.titel, art: e.art, zeitschaetzung_min: e.zeitschaetzungMin, unteraufgaben: e.unteraufgaben })
    .select(FELDER)
    .single();
  if (error) throw new Error(fehlerText(error.code));
  revalidatePath("/");
  return vorlageAusZeile(data);
}

export async function vorlageAendern(id: string, eingabe: VorlageEingabe): Promise<Vorlage> {
  const { supabase } = await angemeldet();
  const geprueft = vorlagePruefen(eingabe);
  if (!geprueft.ok) throw new Error(geprueft.fehler);
  const e = geprueft.wert;
  const { data, error } = await supabase
    .from("aufgabe_vorlage")
    .update({ name: e.name, titel: e.titel, art: e.art, zeitschaetzung_min: e.zeitschaetzungMin, unteraufgaben: e.unteraufgaben })
    .eq("id", id)
    .select(FELDER)
    .single();
  if (error) throw new Error(fehlerText(error.code));
  revalidatePath("/");
  return vorlageAusZeile(data);
}

export async function vorlageLoeschen(id: string) {
  const { supabase } = await angemeldet();
  const { error } = await supabase.from("aufgabe_vorlage").delete().eq("id", id);
  if (error) throw new Error("Löschen hat nicht geklappt.");
  revalidatePath("/");
}

export type VorlageAnwenden = {
  /** Abweichender Titel, z. B. „Übungsblatt 5“ statt „Übungsblatt“. */
  titel?: string | null;
  fachId: string | null;
  /** ISO-Zeitpunkt; Abgabe und Prüfung brauchen ihn, Aufgaben nicht. */
  faelligAm: string | null;
};

/**
 * Legt aus einer Vorlage eine Aufgabe an. Unteraufgaben bekommen das Datum der Hauptaufgabe;
 * bei Abgabe und Prüfung werden sie als Unteraufgaben mit Datum angelegt, bei Aufgaben als Unterpunkte.
 */
export async function ausVorlageAnlegen(vorlageId: string, eingabe: VorlageAnwenden) {
  const { supabase, user } = await angemeldet();
  const { data: zeile, error: ladeFehler } = await supabase.from("aufgabe_vorlage").select(FELDER).eq("id", vorlageId).single();
  if (ladeFehler || !zeile) throw new Error("Vorlage nicht gefunden.");
  const v = vorlageAusZeile(zeile);
  const titel = (eingabe.titel ?? "").trim() || v.titel;
  if (titel.length > 200) throw new Error("Der Titel darf höchstens 200 Zeichen haben.");
  const faellig = eingabe.faelligAm && !Number.isNaN(Date.parse(eingabe.faelligAm)) ? new Date(eingabe.faelligAm).toISOString() : null;

  if (v.art === "AUFGABE") {
    const { data, error } = await supabase
      .from("todo")
      .insert({ user_id: user.id, titel, fach_id: eingabe.fachId, faellig_am: faellig, zeitschaetzung_min: v.zeitschaetzungMin, prioritaet: "MITTEL" })
      .select("id")
      .single();
    if (error) throw new Error("Anlegen hat nicht geklappt.");
    if (v.unteraufgaben.length) {
      await supabase.from("todo").insert(
        v.unteraufgaben.map((t) => ({ user_id: user.id, titel: t, fach_id: eingabe.fachId, faellig_am: faellig, prioritaet: "MITTEL" as const, parent_id: data.id })),
      );
    }
  } else if (v.art === "ABGABE") {
    if (!faellig) throw new Error("Eine Abgabe braucht ein Datum.");
    const { data, error } = await supabase
      .from("deadline")
      .insert({ user_id: user.id, titel, fach_id: eingabe.fachId, faellig_am: faellig, typ: "ABGABE", kategorie: "NORMAL", zeitschaetzung_min: v.zeitschaetzungMin })
      .select("id")
      .single();
    if (error) throw new Error("Anlegen hat nicht geklappt.");
    if (v.unteraufgaben.length) {
      await supabase.from("deadline").insert(
        v.unteraufgaben.map((t) => ({ user_id: user.id, titel: t, fach_id: eingabe.fachId, faellig_am: faellig, typ: "SONSTIGE" as const, kategorie: "NORMAL" as const, parent_deadline_id: data.id })),
      );
    }
  } else {
    if (!faellig || !eingabe.fachId) throw new Error("Eine Prüfung braucht Fach und Datum.");
    const { data, error } = await supabase
      .from("pruefung")
      .insert({ user_id: user.id, titel, fach_id: eingabe.fachId, datum: faellig, status: "ANSTEHEND", zeitschaetzung_min: v.zeitschaetzungMin })
      .select("id")
      .single();
    if (error) throw new Error("Anlegen hat nicht geklappt.");
    await supabase.from("note").insert({ user_id: user.id, fach_id: eingabe.fachId, titel, datum: berlinDatum(new Date(faellig)), gewicht: 1, wert: null, pruefung_id: data.id });
    if (v.unteraufgaben.length) {
      await supabase.from("deadline").insert(
        v.unteraufgaben.map((t) => ({ user_id: user.id, titel: t, fach_id: eingabe.fachId, faellig_am: faellig, typ: "SONSTIGE" as const, kategorie: "NORMAL" as const, pruefung_id: data.id })),
      );
    }
  }

  revalidatePath("/");
  await kalenderAbgleichAnstossen(supabase);
}
