import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { istFaellig } from "@/lib/karteikarten/wiederholung";
import { Einrichtung } from "@/components/zustand";
import { Lernmodus } from "@/components/karteikarten/lernmodus";
import { kiKonfiguriert } from "@/lib/ki/anbieter";

export default async function LernSeite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: stapel, error }, { data: karten }] = await Promise.all([
    supabase.from("kk_stapel").select("id, name, fach:fach_id(name, farbe)").eq("id", id).maybeSingle(),
    supabase
      .from("kk_karte")
      .select("id, stapel_id, vorderseite, rueckseite, naechste_abfrage, intervall_tage, leichtigkeit, wiederholungen, fehler, zuletzt_gelernt, erstellt_am, quelle_notiz_id, quelle:quelle_notiz_id(titel)")
      .eq("stapel_id", id),
  ]);

  if (tabelleFehlt(error)) {
    return <Einrichtung bereich="Karteikarten" />;
  }
  if (error?.code === "22P02") notFound();
  if (error) throw new Error(error.message);
  if (!stapel) notFound();

  const alle = karten ?? [];
  const faellige = alle.filter((k) => istFaellig(k.naechste_abfrage));
  const fach = Array.isArray(stapel.fach) ? (stapel.fach[0] ?? null) : stapel.fach;
  return (
    <Lernmodus
      key={stapel.id}
      stapel={[{ id: stapel.id, name: stapel.name, fach }]}
      karten={alle}
      faellige={faellige}
      kiVerfuegbar={kiKonfiguriert()}
      zurueck={{ href: `/karteikarten/${stapel.id}`, text: stapel.name }}
    />
  );
}
