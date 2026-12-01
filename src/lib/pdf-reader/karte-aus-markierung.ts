/**
 * PDF-Reader „aus dem Lesen werden Karten“ (Aufgabe 14): aus einer Markierung eine Karteikarte ohne KI.
 * Mit eigener Notiz ist die Notiz die Frage; sonst wird das wichtigste Wort zur Lücke (Lückentext).
 * Reine Funktion, getestet in karte-aus-markierung.test.ts.
 */
const STOPP = new Set(["werden", "wurden", "zwischen", "darüber", "außerdem", "beispielsweise", "insbesondere", "bezeichnet", "unterschieden", "tatsächlich"]);

/** Wichtigstes Wort: das längste Wort ab 6 Buchstaben, bevorzugt großgeschrieben (Fachbegriff), keine Füllwörter */
export function schluesselwort(text: string): string | null {
  const woerter = text.match(/[\p{L}][\p{L}-]{5,}/gu) ?? [];
  const kandidaten = woerter.filter((w) => !STOPP.has(w.toLowerCase()));
  if (!kandidaten.length) return null;
  const gross = kandidaten.filter((w) => /^\p{Lu}/u.test(w));
  const liste = gross.length ? gross : kandidaten;
  return liste.reduce((a, b) => (b.length > a.length ? b : a));
}

export function karteAus(m: { text: string; notiz: string | null }): { vorderseite: string; rueckseite: string } {
  const text = m.text.replace(/\s+/g, " ").trim();
  const notiz = m.notiz?.trim();
  if (notiz) return { vorderseite: notiz.slice(0, 2000), rueckseite: text.slice(0, 5000) };
  const wort = schluesselwort(text);
  if (!wort) return { vorderseite: `Was steht hier? ${text.slice(0, 300)}`, rueckseite: text.slice(0, 5000) };
  const luecke = text.replace(new RegExp(`(^|[^\\p{L}])${wort.replace(/[-]/g, "\\-")}(?![\\p{L}])`, "u"), "$1……");
  return { vorderseite: `Ergänze: ${luecke.slice(0, 1800)}`, rueckseite: wort };
}
