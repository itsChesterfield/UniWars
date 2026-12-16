"use server";

import { createClient } from "@/lib/supabase/server";
import { crossrefAlsFelder, doiAus, type DoiFelder } from "@/lib/literatur/doi";

/** Öffentliche Crossref-Schnittstelle, ohne Schlüssel. In der Prüfumgebung über LITERATUR_DOI_BASIS umleitbar. */
const BASIS = process.env.LITERATUR_DOI_BASIS || "https://api.crossref.org";

export type DoiErgebnis = { ok: true; felder: DoiFelder } | { ok: false; fehler: string };

/**
 * Aufgabe 14: DOI nachschlagen und Felder liefern. Speichert nichts; nur angemeldete Nutzer.
 * Fehler kommen als Satz zurück, damit die Seite sie dort zeigt, wo die Eingabe steht.
 */
export async function doiNachschlagen(eingabe: string): Promise<DoiErgebnis> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, fehler: "Bitte melde dich an." };
  const doi = doiAus(typeof eingabe === "string" ? eingabe.slice(0, 500) : "");
  if (!doi) return { ok: false, fehler: "Darin steht keine DOI. Eine DOI beginnt mit 10. und steht oft im Link nach doi.org." };
  try {
    const antwort = await fetch(`${BASIS}/works/${encodeURIComponent(doi)}`, {
      headers: { accept: "application/json", "user-agent": "UniVerse (https://www.universe-app.org)" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 86_400 },
    });
    if (antwort.status === 404) return { ok: false, fehler: "Zu dieser DOI ist nichts bekannt. Prüf die Schreibweise." };
    if (!antwort.ok) return { ok: false, fehler: "Der DOI-Dienst antwortet gerade nicht." };
    const json = (await antwort.json()) as { message?: Parameters<typeof crossrefAlsFelder>[0] };
    const felder = json.message ? crossrefAlsFelder(json.message, doi) : null;
    if (!felder) return { ok: false, fehler: "Zu dieser DOI fehlen Titel oder Jahr. Trag die Quelle von Hand ein." };
    return { ok: true, felder };
  } catch {
    return { ok: false, fehler: "Der DOI-Dienst antwortet gerade nicht." };
  }
}
