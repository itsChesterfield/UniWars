/** Reine Rechnung für „Es fliegt an seinen Platz“ (lib/bewegung/ablegen.ts), ohne Browser. */
export type Rechteck = { left: number; top: number; width: number; height: number };

/** Kleinste Größe beim Ankommen, damit die Kopie am Ziel nicht zum Punkt schrumpft */
const MIN_SKALA = 0.18;

/**
 * Ziel-Transform für die fliegende Kopie: von der Mitte von `von` zur Mitte von `nach`,
 * auf die Breite des Ziels verkleinert (nie größer als vorher, nie kleiner als MIN_SKALA).
 */
export function ablegeZiel(von: Rechteck, nach: Rechteck): { dx: number; dy: number; skala: number } {
  const dx = nach.left + nach.width / 2 - (von.left + von.width / 2);
  const dy = nach.top + nach.height / 2 - (von.top + von.height / 2);
  const roh = von.width > 0 ? nach.width / von.width : 1;
  const skala = Math.min(1, Math.max(MIN_SKALA, roh));
  return { dx: Math.round(dx), dy: Math.round(dy), skala: Math.round(skala * 1000) / 1000 };
}
