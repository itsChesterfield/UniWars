// Präsentationen (PRÄ-01 … PRÄ-07): Datenmodell der Folien.

export type Layout = "TITEL" | "TEXT" | "BILD" | "ZWEISPALTIG";
export type Design = "HELL" | "DUNKEL" | "GOLD";

export type Folie = {
  id: string;
  layout: Layout;
  titel: string;
  /** TITEL: Untertitel · TEXT: Aufzählung (eine Zeile = ein Punkt) · ZWEISPALTIG: linke Spalte */
  text: string;
  /** ZWEISPALTIG: rechte Spalte */
  text2: string;
  /** BILD: Datei-ID aus der Dateiablage */
  bild: string | null;
  /** Probelauf (Aufgabe 14): geplante Redezeit in Sekunden (ältere Folien haben das Feld nicht) */
  ziel?: number | null;
  /** Probelauf: gemessene Zeit im letzten Probelauf in Sekunden */
  probe?: number | null;
};

export const LAYOUTS: { wert: Layout; name: string; beschreibung: string }[] = [
  { wert: "TITEL", name: "Titel", beschreibung: "Großer Titel + Untertitel" },
  { wert: "TEXT", name: "Titel & Text", beschreibung: "Überschrift + Aufzählung" },
  { wert: "BILD", name: "Titel & Bild", beschreibung: "Überschrift + ein Bild" },
  { wert: "ZWEISPALTIG", name: "Zweispaltig", beschreibung: "Überschrift + zwei Textspalten" },
];

export const DESIGNS: { wert: Design; name: string }[] = [
  { wert: "HELL", name: "Hell" },
  { wert: "DUNKEL", name: "Dunkel" },
  { wert: "GOLD", name: "UniVerse-Gold" },
];

export const MAX_FOLIEN = 200;

function neueId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function neueFolie(layout: Layout, titel = ""): Folie {
  return { id: neueId(), layout, titel, text: "", text2: "", bild: null };
}

export function duplizieren(f: Folie): Folie {
  return { ...f, id: neueId() };
}

const LAYOUT_WERTE = new Set(LAYOUTS.map((l) => l.wert));

/** Sekunden für Ziel und Probe: ganze Zahl von 1 bis 3600, sonst null */
function sekunden(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 1 ? Math.min(3600, Math.round(v)) : null;
}

/** Folie gilt im Probelauf als zu lang, wenn sie ein Viertel über ihrem Ziel liegt */
export const ZU_LANG = 1.25;

export function probeStand(folien: readonly Folie[]): { ziel: number; probe: number; zuLang: string[]; gemessen: boolean } {
  const ziel = folien.reduce((n, f) => n + (f.ziel ?? 0), 0);
  const probe = folien.reduce((n, f) => n + (f.probe ?? 0), 0);
  const zuLang = folien.filter((f) => f.ziel && f.probe && f.probe > f.ziel * ZU_LANG).map((f) => f.id);
  return { ziel, probe, zuLang, gemessen: folien.some((f) => f.probe) };
}

/** „2:30“ aus Sekunden */
export function zeitText(sek: number | null | undefined): string {
  if (!sek) return "0:00";
  return `${Math.floor(sek / 60)}:${String(Math.round(sek % 60)).padStart(2, "0")}`;
}

/** „2:30“, „2,5“ oder „150“ (Sekunden) lesen; leer heißt kein Ziel */
export function zeitLesen(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  const m = t.match(/^(\d{1,2}):(\d{1,2})$/);
  if (m) return sekunden(Number(m[1]) * 60 + Number(m[2]));
  const z = Number(t);
  if (!Number.isFinite(z)) return null;
  return sekunden(z <= 30 ? z * 60 : z);
}

/** Robust einlesen (Server und Client). */
export function folienLesen(roh: unknown): Folie[] {
  if (!Array.isArray(roh)) return [];
  return roh.slice(0, MAX_FOLIEN).flatMap((f) => {
    if (!f || typeof f !== "object") return [];
    const o = f as Record<string, unknown>;
    const layout = LAYOUT_WERTE.has(o.layout as Layout) ? (o.layout as Layout) : "TEXT";
    const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    return [
      {
        id: typeof o.id === "string" && o.id ? o.id.slice(0, 64) : neueId(),
        layout,
        titel: text(o.titel, 300),
        text: text(o.text, 5000),
        text2: text(o.text2, 5000),
        bild: typeof o.bild === "string" && /^[0-9a-f-]{36}$/.test(o.bild) ? o.bild : null,
        ziel: sekunden(o.ziel),
        probe: sekunden(o.probe),
      },
    ];
  });
}

export function designLesen(roh: unknown): Design {
  return roh === "DUNKEL" || roh === "GOLD" ? roh : "HELL";
}

/** Aufzählung: jede nicht leere Zeile ist ein Punkt (führende "-"/"•" werden entfernt). */
export function punkte(text: string): string[] {
  return text
    .split("\n")
    .map((z) => z.replace(/^\s*[-•*]\s?/, "").trim())
    .filter(Boolean);
}

export function verschieben<T>(liste: T[], von: number, nach: number): T[] {
  if (von === nach || von < 0 || nach < 0 || von >= liste.length || nach >= liste.length) return liste;
  const kopie = [...liste];
  const [element] = kopie.splice(von, 1);
  kopie.splice(nach, 0, element);
  return kopie;
}
