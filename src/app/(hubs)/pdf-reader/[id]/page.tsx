import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tabelleFehlt } from "@/lib/hubs/datenbank";
import { EinrichtungHinweis, HubKopf } from "@/components/hubs/hub-bausteine";
import { PdfNotch } from "@/components/pdf-reader/pdf-notch";
import { PdfReader } from "@/components/pdf-reader/pdf-reader";
import { alsRechtecke, istFarbe } from "@/lib/pdf-reader/markierungen";
import { markdownAlsText } from "@/lib/markdown-text";
import { fachFarbe } from "@/lib/fach-farben";

export default async function PdfAnsehenSeite({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ seite?: string }>;
}) {
  const { id } = await params;
  // ?seite=12 – z. B. aus einer Verlinkung [[Skript.pdf#S12]] in einer Notiz
  const seite = Number((await searchParams).seite);
  const zielSeite = Number.isSafeInteger(seite) && seite > 0 ? seite : null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) notFound();
  const [{ data: datei, error }, { data: stand }, { data: markierungen }, { data: links }, { count: eingelesen }, { data: pdfs }] = await Promise.all([
    supabase.from("datei").select("id, name, mime_typ, speicher_pfad, fach_id").eq("id", id).maybeSingle(),
    supabase.from("pdf_stand").select("letzte_seite, lesezeichen").eq("datei_id", id).maybeSingle(),
    // Fehlt die Tabelle noch, bleibt die Liste einfach leer
    supabase.from("pdf_markierung").select("id, seite, farbe, rechtecke, text, notiz").eq("datei_id", id).order("seite").order("erstellt_am"),
    // Notizen, die auf diese PDF verlinken (Seitenleiste)
    supabase.from("notiz_link").select("von_notiz_id, seite").eq("ziel_datei_id", id),
    // Hat UniVerse Studio den Text schon? (sonst liest der Reader ihn einmal ein)
    supabase.from("quelle_seite").select("seite", { count: "exact", head: true }).eq("datei_id", id),
    supabase.from("datei").select("id, name").eq("mime_typ", "application/pdf"),
  ]);
  const seitenProNotiz = new Map<string, number[]>();
  for (const l of links ?? []) {
    const liste = seitenProNotiz.get(l.von_notiz_id) ?? [];
    if (l.seite && !liste.includes(l.seite)) liste.push(l.seite);
    seitenProNotiz.set(l.von_notiz_id, liste);
  }
  const { data: notizen } = seitenProNotiz.size
    ? await supabase.from("notiz").select("id, titel, inhalt, geaendert_am").in("id", [...seitenProNotiz.keys()]).order("geaendert_am", { ascending: false })
    : { data: [] as { id: string; titel: string; inhalt: string; geaendert_am: string }[] };

  // Aufgabe 17, Schritt 7b: Markierungen in der Fachfarbe
  const { data: fach } = datei?.fach_id ? await supabase.from("fach").select("farbe").eq("id", datei.fach_id).maybeSingle() : { data: null };

  if (tabelleFehlt(error)) {
    return (
      <>
        <HubKopf titel="PDF-Reader" />
        <EinrichtungHinweis hub="Der PDF-Reader" />
      </>
    );
  }
  if (error?.code === "22P02") notFound();
  if (error) throw new Error(error.message);
  if (!datei || datei.mime_typ !== "application/pdf") notFound();

  return (
    <>
      <PdfReader
        kopf={<PdfNotch userId={user.id} aktuell={{ id: datei.id, name: datei.name }} verfuegbar={pdfs ?? []} />}
        key={`${datei.id}:${zielSeite ?? "letzte"}`}
        datei={{ id: datei.id, name: datei.name }}
        fachFarbe={fachFarbe(fach?.farbe)}
        url={`/dateiablage/inhalt/${datei.id}`}
        startSeite={zielSeite ?? stand?.letzte_seite ?? 1}
        startLesezeichen={stand?.lesezeichen ?? []}
        eingelesen={eingelesen ?? 0}
        startNotizen={(notizen ?? []).map((n) => ({
          id: n.id,
          titel: n.titel,
          vorschau: markdownAlsText(n.inhalt.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_g, z: string, l?: string) => l ?? z)).slice(0, 140),
          seiten: (seitenProNotiz.get(n.id) ?? []).sort((a, b) => a - b),
        }))}
        startMarkierungen={(markierungen ?? []).map((m) => ({
          ...m,
          farbe: istFarbe(m.farbe) ? m.farbe : "GELB",
          rechtecke: alsRechtecke(m.rechtecke),
        }))}
      />
    </>
  );
}
