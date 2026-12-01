/**
 * Literatur „Quelle einwerfen“ (Aufgabe 14): DOI aus Link oder Text lesen und die Antwort der öffentlichen
 * Crossref-Schnittstelle in Quellenfelder übersetzen. Ohne KI. Reine Funktionen, getestet in doi.test.ts.
 */
import type { QuellenTyp } from "./apa.ts";

export type DoiFelder = { typ: QuellenTyp; autoren: string; titel: string; jahr: number; verlag: string; url: string; seiten: string };

/** DOI aus „10.1007/…“, „doi:10.…“, „https://doi.org/10.…“ oder einem Verlagslink mit DOI */
export function doiAus(eingabe: string): string | null {
  const t = decodeURIComponent(eingabe.trim()).replace(/^doi:\s*/i, "");
  const m = t.match(/10\.\d{4,9}\/[^\s"<>?#]+/);
  if (!m) return null;
  return m[0].replace(/[.,;)\]]+$/, "");
}

type Crossref = {
  type?: string;
  title?: string[];
  author?: { given?: string; family?: string; name?: string }[];
  editor?: { given?: string; family?: string }[];
  issued?: { "date-parts"?: number[][] };
  published?: { "date-parts"?: number[][] };
  "container-title"?: string[];
  publisher?: string;
  volume?: string;
  issue?: string;
  page?: string;
  "edition-number"?: string;
  DOI?: string;
};

const BUCH = new Set(["book", "monograph", "edited-book", "reference-book", "book-set"]);

/** Crossref-Antwort (das Feld `message`) als Quellenfelder; null, wenn Titel oder Jahr fehlen */
export function crossrefAlsFelder(m: Crossref, doi: string): DoiFelder | null {
  const titel = m.title?.[0]?.replace(/\s+/g, " ").trim();
  const jahr = m.issued?.["date-parts"]?.[0]?.[0] ?? m.published?.["date-parts"]?.[0]?.[0];
  if (!titel || !jahr) return null;
  const personen = m.author?.length ? m.author : (m.editor ?? []);
  const autoren = personen
    .map((p) => ("name" in p && p.name ? p.name : [p.family, p.given].filter(Boolean).join(", ")))
    .filter(Boolean)
    .join("; ");
  const typ: QuellenTyp = BUCH.has(m.type ?? "") ? "BUCH" : "ARTIKEL";
  let verlag = "";
  if (typ === "ARTIKEL") {
    const heft = [m.volume, m.issue ? `(${m.issue})` : ""].filter(Boolean).join("");
    verlag = [m["container-title"]?.[0], heft].filter(Boolean).join(", ");
  } else {
    verlag = m.publisher ?? "";
  }
  // Auflage nach APA hinter den Titel: „Psychologische Diagnostik (6. Aufl.)“
  const auflage = typ === "BUCH" && m["edition-number"] && m["edition-number"] !== "1" ? ` (${m["edition-number"]}. Aufl.)` : "";
  return { typ, autoren, titel: titel + auflage, jahr, verlag, url: `https://doi.org/${m.DOI ?? doi}`, seiten: (m.page ?? "").replace("-", "–") };
}
