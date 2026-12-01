import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { Icon } from "@/components/nav-icon";
import { Einrichtung, Zustand } from "@/components/zustand";
import { Bereichskopf } from "@/components/hubs/bereichskopf";
import { LernRaeume } from "@/components/lernraum/raeume";
import { anzahlFaellig } from "@/lib/karteikarten/wiederholung";
import { naechsterSchritt, raumStand, raumUnter } from "@/lib/lernraum-schritt";

export const metadata = { title: "Lernraum · UniVerse" };

/** Lernraum: ein Raum pro Fach – Quellen sind die PDFs und Notizen des Fachs. */
export default async function LernraumUebersicht() {
  const supabase = await createClient();
  const [{ data: faecher, error: fachFehler }, { data: pdfs }, { data: notizen }, { data: raeume, error }, { data: stapel }, { data: karten }, { data: abgaben }, { data: pruefungen }] = await Promise.all([
    supabase.from("fach").select("id, name, farbe").eq("aktiv", true).order("erstellt_am", { ascending: true }),
    supabase.from("datei").select("fach_id").eq("mime_typ", "application/pdf"),
    supabase.from("notiz").select("fach_id"),
    supabase.from("lernraum").select("fach_id, geaendert_am"),
    // Aufgabe 14: für Ring und nächsten Schritt je Fach
    supabase.from("kk_stapel").select("id, fach_id"),
    supabase.from("kk_karte").select("stapel_id, naechste_abfrage"),
    supabase.from("deadline").select("id, titel, faellig_am, fach_id").eq("erledigt", false),
    supabase.from("pruefung").select("id, titel, datum, fach_id").eq("status", "ANSTEHEND"),
  ]);
  if (tabelleFehlt(error)) return <Einrichtung bereich="Der Lernraum" />;
  if (error || fachFehler) throw new Error((error ?? fachFehler)?.message);
  const zaehlen = (liste: { fach_id: string | null }[] | null, id: string) => (liste ?? []).filter((x) => x.fach_id === id).length;
  const jetzt = new Date();

  return (
    <>
      <Bereichskopf
        titel="Lernraum"
        untertitel={(faecher ?? []).length ? undefined : "Studio antwortet aus deinen Skripten und Notizen, belegt jede Aussage und baut dir Lernzettel, Quiz und Karteikarten."}
      />
      {(faecher ?? []).length === 0 ? (
        <Zustand
          art="leer"
          icon="lernraum"
          titel="Noch keine Fächer."
          aktion={
            <Link href="/faecher" className="knopf neben klein">
              <Icon name="plus" groesse={16} />
              Fach anlegen
            </Link>
          }
        >
          Jedes Fach bekommt automatisch einen Lernraum mit seinen PDFs und Notizen als Quellen.
        </Zustand>
      ) : (
        <LernRaeume
          raeume={(faecher ?? []).map((f) => {
            const zuletzt = (raeume ?? []).find((r) => r.fach_id === f.id)?.geaendert_am;
            const eigeneStapel = (stapel ?? [])
              .filter((s) => s.fach_id === f.id)
              .map((s) => {
                const k = (karten ?? []).filter((x) => x.stapel_id === s.id);
                return { id: s.id, anzahl: k.length, faellig: anzahlFaellig(k, jetzt) };
              });
            const daten = {
              fachId: f.id,
              stapel: eigeneStapel,
              abgaben: (abgaben ?? []).filter((a) => a.fach_id === f.id),
              pruefungen: (pruefungen ?? []).filter((p) => p.fach_id === f.id),
            };
            const kartenZahl = eigeneStapel.reduce((n, s) => n + s.anzahl, 0);
            const faellig = eigeneStapel.reduce((n, s) => n + s.faellig, 0);
            return {
              fachId: f.id,
              name: f.name,
              farbe: f.farbe,
              stand: raumStand(daten),
              unter: raumUnter(daten, jetzt),
              schritt: naechsterSchritt(daten, jetzt),
              inhalt: [
                { a: "Karteikarten", b: kartenZahl ? `${kartenZahl}, davon ${faellig} fällig` : "noch keine" },
                { a: "PDFs", b: String(zaehlen(pdfs, f.id)) },
                { a: "Notizen", b: String(zaehlen(notizen, f.id)) },
                { a: "Zuletzt im Raum", b: zuletzt ? new Date(zuletzt).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "noch nicht geöffnet" },
              ],
            };
          })}
        />
      )}
    </>
  );
}
