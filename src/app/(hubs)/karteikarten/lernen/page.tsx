import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { alleZeilen } from "@/lib/supabase/alle-zeilen";
import { istFaellig } from "@/lib/karteikarten/wiederholung";
import { vorschlaegeBerechnen } from "@/lib/karteikarten/vorschlaege";
import { berlinDatum, berlinUhrzeit, berlinWochentag } from "@/lib/zeit";
import { Einrichtung } from "@/components/zustand";
import { Lernmodus } from "@/components/karteikarten/lernmodus";
import { kiKonfiguriert } from "@/lib/ki/anbieter";

export const metadata = { title: "Lernrunde · UniVerse" };

/**
 * „Runde starten“ (Aufgabe 15): alle fälligen Karten aus allen Stapeln, mit `?fachId=` nur aus einem Fach.
 * Die Stapel kommen in der Reihenfolge der Vorschläge (Prüfung, Vorlesung, meiste fällige).
 */
export default async function RundeSeite({ searchParams }: { searchParams: Promise<{ fachId?: string }> }) {
  const { fachId } = await searchParams;
  const supabase = await createClient();
  let stapelAbfrage = supabase.from("kk_stapel").select("id, name, fach_id, erstellt_am, geaendert_am, fach:fach_id(name, farbe)");
  if (fachId) stapelAbfrage = stapelAbfrage.eq("fach_id", fachId);
  const [{ data: stapel, error }, { data: karten }, { data: pruefungen }, { data: vorlesungen }] = await Promise.all([
    stapelAbfrage,
    alleZeilen((von, bis) =>
      supabase
        .from("kk_karte")
        .select("id, stapel_id, vorderseite, rueckseite, naechste_abfrage, intervall_tage, leichtigkeit, wiederholungen, fehler, zuletzt_gelernt, erstellt_am, quelle_notiz_id, quelle:quelle_notiz_id(titel)")
        .order("id")
        .range(von, bis),
    ),
    supabase.from("pruefung").select("fach_id, datum, titel").eq("status", "ANSTEHEND"),
    supabase.from("stundenplan_eintrag").select("fach_id, tag, start_zeit"),
  ]);
  if (tabelleFehlt(error)) return <Einrichtung bereich="Karteikarten" />;
  if (error) throw new Error(error.message);

  const ids = new Set((stapel ?? []).map((s) => s.id));
  const eigene = (karten ?? []).filter((k) => ids.has(k.stapel_id));
  const faellige = eigene.filter((k) => istFaellig(k.naechste_abfrage));
  const mitFaelligen = (stapel ?? [])
    .map((s) => ({ ...s, anzahl: eigene.filter((k) => k.stapel_id === s.id).length, faellig: faellige.filter((k) => k.stapel_id === s.id).length }))
    .filter((s) => s.faellig > 0);

  const jetzt = new Date();
  const vorschlaege = vorschlaegeBerechnen(
    mitFaelligen,
    (pruefungen ?? []).map((p) => ({ ...p, datum: berlinDatum(new Date(p.datum)) })),
    vorlesungen ?? [],
    { datum: berlinDatum(jetzt), tag: berlinWochentag(jetzt), uhr: berlinUhrzeit(jetzt) },
  ).map((v) => v.stapel.id);
  const rang = (id: string) => (vorschlaege.indexOf(id) < 0 ? vorschlaege.length : vorschlaege.indexOf(id));
  const reihe = [...mitFaelligen].sort((a, b) => rang(a.id) - rang(b.id) || b.faellig - a.faellig);
  const inRunde = new Set(reihe.map((s) => s.id));

  return (
    <Lernmodus
      stapel={reihe.map((s) => ({ id: s.id, name: s.name, fach: Array.isArray(s.fach) ? (s.fach[0] ?? null) : s.fach }))}
      karten={eigene.filter((k) => inRunde.has(k.stapel_id))}
      faellige={faellige}
      kiVerfuegbar={kiKonfiguriert()}
      zurueck={{ href: "/karteikarten", text: "Alle Stapel" }}
    />
  );
}
