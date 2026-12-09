import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Vorlesungsmodus } from "@/components/vorlesung/vorlesungsmodus";
import { passtZumWochentag, wirksamerStatus } from "@/lib/termin-status";
import { berlinDatum } from "@/lib/zeit";

export const metadata = { title: "Vorlesungsmodus · UniVerse" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * FEA-163 Paket 5: Vorlesungsmodus eines Termins. Mitschrift (eine Notiz pro Vorlesung und Tag, wie NOT-08)
 * und daneben, was zum Fach gehört: PDFs, Notizen und Aufnahmen. Erreichbar über das Banner 5 Minuten vor Beginn.
 */
export default async function VorlesungSeite({
  params,
  searchParams,
}: {
  params: Promise<{ eintragId: string }>;
  searchParams: Promise<{ datum?: string }>;
}) {
  const [{ eintragId }, { datum: datumParam }] = await Promise.all([params, searchParams]);
  if (!UUID.test(eintragId)) notFound();
  const datum = typeof datumParam === "string" && /^\d{4}-\d{2}-\d{2}$/.test(datumParam) ? datumParam : berlinDatum(new Date());

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: eintrag, error } = await supabase
    .from("stundenplan_eintrag")
    .select("id, fach_id, tag, start_zeit, end_zeit, raum, dozent, ort, besonderheit, fach(id, name, farbe)")
    .eq("id", eintragId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!eintrag || !eintrag.fach || !passtZumWochentag(datum, eintrag.tag)) notFound();
  const fach = eintrag.fach;

  const [{ data: ausnahmen }, { data: mitschrift }, { data: pdfs }, { data: notizen }, { data: aufnahmen }] = await Promise.all([
    supabase.from("stundenplan_ausnahme").select("eintrag_id, datum, ort, besonderheit").eq("eintrag_id", eintrag.id).eq("datum", datum),
    supabase.from("notiz").select("id, titel, inhalt, fach_id").eq("stundenplan_eintrag_id", eintrag.id).eq("vorlesung_datum", datum).limit(1).maybeSingle(),
    supabase.from("datei").select("id, name").eq("fach_id", fach.id).eq("mime_typ", "application/pdf").order("geaendert_am", { ascending: false }).limit(12),
    supabase.from("notiz").select("id, titel").eq("fach_id", fach.id).order("geaendert_am", { ascending: false }).limit(9),
    supabase.from("transkript").select("id, titel").eq("fach_id", fach.id).order("erstellt_am", { ascending: false }).limit(5),
  ]);

  const status = wirksamerStatus(eintrag, ausnahmen ?? [], datum);

  return (
    <Vorlesungsmodus
      // Neuer Termin: Editor und Zustand frisch aufbauen
      key={`${eintrag.id}|${datum}`}
      eintragId={eintrag.id}
      datum={datum}
      heute={berlinDatum(new Date())}
      fach={fach}
      zeit={{ start: eintrag.start_zeit.slice(0, 5), ende: eintrag.end_zeit.slice(0, 5) }}
      raum={eintrag.raum}
      dozent={eintrag.dozent}
      status={status}
      mitschrift={mitschrift ?? null}
      pdfs={pdfs ?? []}
      notizen={(notizen ?? []).filter((n) => n.id !== mitschrift?.id).slice(0, 8)}
      aufnahmen={aufnahmen ?? []}
    />
  );
}
