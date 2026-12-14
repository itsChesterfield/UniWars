/**
 * Acht feste Fachfarben (DESIGN.md Abschnitt 2). Gespeichert wird der dunkle Wert als Hex;
 * angezeigt wird über `fachFarbe()` das Token des Designs, damit Hochschule den dunkleren Ton bekommt.
 * Reihenfolge = Standardvergabe: Kobalt, Flieder und Magenta liegen nah am verbrauchten Lila und kommen zuletzt.
 */
export const FACH_TOENE = [
  { name: "farn", wert: "#76CF8A", farbton: 150 },
  { name: "himbeere", wert: "#E57693", farbton: 5 },
  { name: "stahl", wert: "#84C9E5", farbton: 225 },
  { name: "moos", wert: "#AFC981", farbton: 125 },
  { name: "stein", wert: "#AEB9C4", farbton: 250 },
  { name: "kobalt", wert: "#759EE9", farbton: 262 },
  { name: "flieder", wert: "#CBA6E8", farbton: 310 },
  { name: "magenta", wert: "#D37DB8", farbton: 340 },
] as const;

const FARB_PALETTE = FACH_TOENE.map((t) => t.wert);

export function naechsteFarbe(faecher: { farbe: string | null }[]): string {
  const genutzt = new Set(faecher.map((f) => f.farbe?.toUpperCase()));
  const frei = FARB_PALETTE.find((c) => !genutzt.has(c));
  return frei ?? FARB_PALETTE[faecher.length % FARB_PALETTE.length];
}

/** Farbton (0 bis 360) und Buntheit (0 bis 1) einer Hex-Farbe, grob genug für die Zuordnung */
function tonUndBuntheit(hex: string): { ton: number; bunt: number } | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { ton: 0, bunt: 0 };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { ton: (h * 60 + 360) % 360, bunt: d };
}

/** HSL-Farbtöne der acht Töne (anders als OKLCH, darum aus den Werten berechnet) */
const HSL_TOENE = FACH_TOENE.map((t) => ({ name: t.name, ...tonUndBuntheit(t.wert)! }));

/**
 * Token für eine gespeicherte Fachfarbe: genau einer der acht Töne, sonst der nächste nach Farbton
 * (alte Farben aus der Zeit vor Aufgabe 17; graue Töne werden Stein). Ohne Farbe: null.
 */
export function fachTon(hex: string | null | undefined): (typeof FACH_TOENE)[number]["name"] | null {
  if (!hex) return null;
  const genau = FACH_TOENE.find((t) => t.wert === hex.toUpperCase());
  if (genau) return genau.name;
  const f = tonUndBuntheit(hex);
  if (!f) return null;
  if (f.bunt < 0.12) return "stein";
  const abstand = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const bunte = HSL_TOENE.filter((t) => t.name !== "stein");
  return bunte.reduce((best, t) => (abstand(t.ton, f.ton) < abstand(best.ton, f.ton) ? t : best)).name;
}

/** CSS-Farbe für eine gespeicherte Fachfarbe, folgt dem Design (hell oder dunkel) */
export function fachFarbe(hex: string | null | undefined): string | null {
  const ton = fachTon(hex);
  return ton ? `var(--fach-${ton})` : null;
}

/** Anzeigename eines Tons für Auswahl und Screenreader, z. B. „Himbeere“. */
export function fachTonName(name: (typeof FACH_TOENE)[number]["name"]): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * FEA-186 (Max 12.12.): Mindmap und Whiteboard bekommen die Fachfarbe, wenn die Datei einem Fach zugeordnet ist.
 * Gold fällt dann aus der Liste (Gold zeigt Zeit); die Fachfarbe steht an `stelle`. Ohne gültige Fachfarbe bleibt die Liste.
 */
export function mitFachFarbe<T extends { name: string; wert: string }>(
  liste: readonly T[],
  fachHex: string | null | undefined,
  stelle: number,
): { name: string; wert: string }[] {
  if (!fachHex || !/^#[0-9a-f]{6}$/i.test(fachHex)) return [...liste];
  const ohneGold = liste.filter((f) => f.name !== "Gold" && f.wert.toLowerCase() !== fachHex.toLowerCase());
  return [...ohneGold.slice(0, stelle), { name: "Fach", wert: fachHex }, ...ohneGold.slice(stelle)];
}

