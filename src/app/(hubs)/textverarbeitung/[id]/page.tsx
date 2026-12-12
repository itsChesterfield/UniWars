import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { Einrichtung } from "@/components/zustand";
import { DokumentEditor } from "@/components/textverarbeitung/dokument-editor";
import { kiKonfiguriert } from "@/lib/ki/anbieter";

export default async function DokumentSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ neu?: string }>;
}) {
  const [{ id }, { neu }] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const [{ data: { user } }, { data: dokument, error }, { data: faecher }, { data: quellen }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("dokument").select("*").eq("id", id).maybeSingle(),
    supabase.from("fach").select("id, name, farbe").eq("aktiv", true).order("erstellt_am", { ascending: true }),
    supabase.from("literatur_quelle").select("id, autoren, titel, jahr, seiten").order("autoren", { ascending: true }),
  ]);

  if (tabelleFehlt(error)) {
    return <Einrichtung bereich="Die Textverarbeitung" />;
  }
  if (error?.code === "22P02") notFound();
  if (error) throw new Error(error.message);
  if (!user || !dokument) notFound();

  return (
    <DokumentEditor key={user.id + dokument.id} konto={user.id} dokument={dokument} faecher={faecher ?? []} quellen={quellen ?? []} istNeu={neu === "1"} kiVerfuegbar={kiKonfiguriert()} />
  );
}
