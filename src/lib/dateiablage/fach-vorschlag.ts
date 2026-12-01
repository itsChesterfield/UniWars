/**
 * Dateiablage „Datei hineinziehen, Fach wird vorgeschlagen“ (Aufgabe 14), ohne KI: Regeln über den Dateinamen.
 * 1. Ein Wort aus dem Fachnamen (ab 4 Buchstaben) steht im Dateinamen.
 * 2. Das Kürzel des Fachs (Anfangsbuchstaben, ab 2) steht als eigenes Wort im Dateinamen („KP_VL4.pdf“).
 * 3. Ein Thema des Fachs steht im Dateinamen.
 * Mehrere Treffer: das Fach mit den meisten Treffern; Gleichstand: kein Vorschlag (lieber nichts als falsch).
 */
export type FachInfo = { id: string; name: string; themen?: string[] };
export type FachVorschlag = { fachId: string; fachName: string; grund: string };

const FUELL = new Set(["und", "der", "die", "das", "des", "für", "fuer", "mit", "von", "zur", "zum", "einführung", "grundlagen", "allgemeine", "teil"]);

const normal = (s: string) =>
  s
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");

/** Wörter eines Textes, klein und ohne Umlaute */
function woerter(s: string): string[] {
  return normal(s).split(/[^a-z0-9]+/).filter(Boolean);
}

export function kuerzel(name: string): string {
  return woerter(name)
    .filter((w) => !FUELL.has(w))
    .map((w) => w[0])
    .join("");
}

export function fachVorschlag(dateiname: string, faecher: readonly FachInfo[]): FachVorschlag | null {
  const ohneEndung = dateiname.replace(/\.[a-z0-9]{1,5}$/i, "");
  const datei = woerter(ohneEndung);
  const dateiText = datei.join(" ");
  const treffer = faecher.map((f) => {
    let punkte = 0;
    let grund = "";
    const fachWoerter = woerter(f.name).filter((w) => w.length >= 4 && !FUELL.has(w));
    // Wortanfang reicht („Diagnostik“ trifft „Diagnostik3“, „Statistik“ trifft „Statistikuebung“)
    const wort = fachWoerter.find((w) => datei.some((d) => d.startsWith(w) || (d.length >= 5 && w.startsWith(d))));
    if (wort) {
      punkte += 2;
      grund = `Im Dateinamen steht „${f.name.split(/\s+/).find((x) => normal(x).startsWith(wort.slice(0, 4))) ?? wort}“.`;
    }
    const k = kuerzel(f.name);
    if (k.length >= 2 && datei.includes(k)) {
      punkte += 2;
      grund ||= `Im Dateinamen steht das Kürzel „${k.toUpperCase()}“.`;
    }
    const thema = (f.themen ?? []).find((t) => t.trim().length >= 4 && dateiText.includes(woerter(t).join(" ")));
    if (thema) {
      punkte += 1;
      grund ||= `„${thema}“ ist ein Thema in diesem Fach.`;
    }
    return { f, punkte, grund };
  });
  const sortiert = treffer.filter((t) => t.punkte > 0).sort((a, b) => b.punkte - a.punkte);
  if (!sortiert.length) return null;
  if (sortiert[1] && sortiert[1].punkte === sortiert[0].punkte) return null;
  return { fachId: sortiert[0].f.id, fachName: sortiert[0].f.name, grund: sortiert[0].grund };
}
