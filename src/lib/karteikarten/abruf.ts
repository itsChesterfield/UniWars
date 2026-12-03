/**
 * Abrufarten der Lernrunde (Aufgabe 15, Entwürfe F und G). Reine Funktionen, getestet in abruf.test.ts.
 *
 * Je Stapel wählbar: Umdrehen (Standard), Lücke, Frei abrufen, Automatisch.
 * „Automatisch“ ist die Abrufleiter: Neu und Im Lernen umdrehen, Frisch gelernt als Lücke, Sitzt frei abrufen.
 * Bei Lücke und Frei abrufen schlägt die Runde eine Bewertung vor; entschieden wird immer selbst.
 */
import { schluesselwort } from "../pdf-reader/karte-aus-markierung.ts";
import { reife, type Bewertung } from "./wiederholung.ts";

export type Abrufart = "umdrehen" | "luecke" | "frei" | "auto";
/** Was eine einzelne Karte tatsächlich verlangt (Automatisch löst sich in eine davon auf) */
export type Abruf = Exclude<Abrufart, "auto">;

export const ABRUFARTEN: { wert: Abrufart; name: string; text: string }[] = [
  { wert: "umdrehen", name: "Umdrehen", text: "Erinnern, umdrehen, selbst einschätzen." },
  { wert: "luecke", name: "Lücke", text: "Den Kernbegriff der Antwort selbst ergänzen." },
  { wert: "frei", name: "Frei abrufen", text: "Die Antwort erst tippen, dann vergleichen." },
  { wert: "auto", name: "Automatisch", text: "Neue Karten umdrehen, frisch gelernte als Lücke, was sitzt, frei abrufen." },
];

export const STANDARD_ABRUFART: Abrufart = "umdrehen";

export function istAbrufart(wert: unknown): wert is Abrufart {
  return wert === "umdrehen" || wert === "luecke" || wert === "frei" || wert === "auto";
}

/** Markdown grob zu Fließtext: für Lücke und Vergleich zählt nur der Wortlaut. */
export function klartext(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\$\$?[^$]*\$\$?/g, " ")
    .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+\.|>)\s+/gm, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const woerter = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}-]*/gu) ?? [];

/** Ab so vielen Wörtern in der Antwort lohnt eine Lücke; kürzere Antworten werden frei abgerufen. */
export const LUECKE_AB_WOERTERN = 4;

export type Luecke = { vor: string; wort: string; nach: string };

/** Lückentext aus der Rückseite: das wichtigste Wort fehlt. null, wenn die Antwort dafür zu kurz ist. */
export function luecke(rueckseite: string): Luecke | null {
  const text = klartext(rueckseite);
  if (woerter(text).length < LUECKE_AB_WOERTERN) return null;
  const wort = schluesselwort(text);
  if (!wort) return null;
  const m = new RegExp(`(^|[^\\p{L}])(${wort.replace(/-/g, "\\-")})(?![\\p{L}])`, "u").exec(text);
  if (!m) return null;
  const start = m.index + m[1].length;
  return { vor: text.slice(0, start), wort, nach: text.slice(start + wort.length) };
}

/** Was diese Karte bei der gewählten Abrufart verlangt. Lücke fällt auf Frei abrufen zurück, wenn keine Lücke geht. */
export function abrufFuer(art: Abrufart, karte: { intervall_tage: number; zuletzt_gelernt: string | null; rueckseite: string }): Abruf {
  let abruf: Abruf;
  if (art !== "auto") abruf = art;
  else {
    const r = reife(karte);
    abruf = r === "neu" || r === "lernen" ? "umdrehen" : r === "jung" ? "luecke" : "frei";
  }
  if (abruf === "luecke" && !luecke(karte.rueckseite)) return "frei";
  return abruf;
}

/** Für den Vergleich: klein, ohne Akzente, ß als ss, nur Buchstaben und Ziffern */
export function normal(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Bearbeitungsabstand (Levenshtein), begrenzt auf kurze Wörter */
export function abstand(a: string, b: string): number {
  if (a === b) return 0;
  const zeile = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let links = i;
    let diag = i - 1;
    for (let j = 1; j <= b.length; j++) {
      const oben = zeile[j];
      const wert = Math.min(oben + 1, links + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = oben;
      zeile[j] = wert;
      links = wert;
    }
  }
  return zeile[b.length];
}

/** Vorschlag für die Lücke: genau getroffen Gewusst, ein Tippfehler War schwer, sonst Nochmal. */
export function vorschlagLuecke(eingabe: string, wort: string): Bewertung {
  const a = normal(eingabe);
  const b = normal(wort);
  if (!a) return 1;
  if (a === b) return 3;
  const erlaubt = b.length >= 8 ? 2 : b.length >= 4 ? 1 : 0;
  return abstand(a, b) <= erlaubt ? 2 : 1;
}

const FUELL = new Set(["der", "die", "das", "und", "oder", "ein", "eine", "einer", "eines", "einem", "einen", "ist", "sind", "mit", "von", "zu", "zur", "zum", "im", "in", "auf", "an", "am", "als", "auch", "nicht", "sich", "es", "sie", "er", "wie", "bei", "aus", "für", "dass", "den", "dem", "des", "wird", "werden"]);
const inhaltsWoerter = (text: string) => new Set(normal(text).split(" ").filter((w) => w.length > 2 && !FUELL.has(w)));

/**
 * Vorschlag für Frei abrufen: Kernbegriff getroffen oder mindestens 60 % der Inhaltswörter Gewusst,
 * mindestens 30 % War schwer, sonst Nochmal. Nur ein Vorschlag, die Person entscheidet.
 */
export function vorschlagFrei(eingabe: string, rueckseite: string): Bewertung {
  const ich = inhaltsWoerter(eingabe);
  if (!ich.size) return 1;
  const soll = inhaltsWoerter(klartext(rueckseite));
  if (!soll.size) return 3;
  const kern = schluesselwort(klartext(rueckseite));
  const getroffen = [...soll].filter((w) => [...ich].some((x) => x === w || (w.length >= 6 && abstand(x, w) <= 1))).length;
  const anteil = getroffen / soll.size;
  if (anteil >= 0.6 || (kern && ich.has(normal(kern)) && anteil >= 0.3)) return 3;
  if (anteil >= 0.3 || (kern && ich.has(normal(kern)))) return 2;
  return 1;
}

/** Schlüssel im Browser-Speicher: gewählte Abrufart je Stapel, bis es ein Feld in der Datenbank gibt (Max). */
export const abrufartSchluessel = (stapelId: string) => `universe-kk-abrufart-${stapelId}`;
