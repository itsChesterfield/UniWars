import { notFound } from "next/navigation";
import { HubKopf } from "@/components/hubs/hub-bausteine";
import { WartelisteVerwaltung } from "@/components/einstellungen/warteliste-verwaltung";
import { adminZugriff } from "@/lib/admin-server";

export const metadata = { title: "Warteliste · UniVerse" };

/** Nur für Admins (public.admins). Alle anderen bekommen eine 404, damit die Seite nicht auffällt. */
export default async function WartelisteVerwaltungSeite() {
  const supabase = await adminZugriff();
  if (!supabase) notFound();

  const { data, error } = await supabase.rpc("warteliste_uebersicht");

  return (
    <>
      <HubKopf
        titel="Warteliste"
        untertitel="Wer sich eingetragen hat, neueste zuerst. Nach dem Freischalten lädst du die Person in Supabase unter Authentication, Users ein."
      />
      {error ? (
        <p role="status">Die Warteliste ist gerade nicht erreichbar. Bitte lade die Seite erneut.</p>
      ) : (
        <WartelisteVerwaltung eintraege={data ?? []} />
      )}
    </>
  );
}
