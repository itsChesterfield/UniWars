/** Notch des Zentralen Hubs: Pfeiltasten und die Markierung mit vorauseilender Kante. Rein, ohne DOM. */

/** Nächster Bereich mit ← und →, ringsum */
export function nachbar(index: number, richtung: 1 | -1, anzahl: number): number {
  return (index + richtung + anzahl) % anzahl;
}

/** Wo Pfeiltasten schon eine Bedeutung haben, wechselt die Notch nicht */
const EIGENE_PFEILE = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const EIGENE_ROLLEN = new Set(["slider", "tab", "radio", "menuitem", "option", "grid", "gridcell", "listbox", "tree", "treeitem", "spinbutton", "textbox", "combobox"]);

export function pfeilFuerNotch(ziel: { tag: string; rolle: string | null; bearbeitbar: boolean; inDialog: boolean; inSegment: boolean }): boolean {
  if (EIGENE_PFEILE.has(ziel.tag) || ziel.bearbeitbar || ziel.inDialog || ziel.inSegment) return false;
  return !(ziel.rolle && EIGENE_ROLLEN.has(ziel.rolle));
}

/**
 * Wischen am Handy (Übergänge im Hub, 16d): ab 56 px waagerecht und deutlich flacher als steil.
 * Nach links gewischt kommt der nächste Bereich (1), nach rechts der vorige (-1), sonst nichts (0).
 */
export function wischRichtung(dx: number, dy: number, schwelle = 56): -1 | 0 | 1 {
  if (Math.abs(dx) < schwelle || Math.abs(dy) * 1.5 > Math.abs(dx)) return 0;
  return dx < 0 ? 1 : -1;
}

/** Wohin gewischt wird: am Rand bleibt man stehen (anders als die Pfeiltasten, die ringsum laufen) */
export const wischZiel = (index: number, richtung: -1 | 0 | 1, anzahl: number): number | null => {
  const z = index + richtung;
  return richtung === 0 || z < 0 || z >= anzahl ? null : z;
};

export type Lage = { x: number; breite: number };

/**
 * Drei Schlüsselbilder für die Markierung (Breite = Breite des Ziels, nur transform):
 * Start auf dem alten Eintrag, Mitte über beide gespannt (vordere Kante eilt voraus), Ende auf dem Ziel.
 */
export function flugBilder(von: Lage, nach: Lage): { transform: string; offset?: number }[] {
  const links = Math.min(von.x, nach.x);
  const rechts = Math.max(von.x + von.breite, nach.x + nach.breite);
  const b = nach.breite || 1;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return [
    { transform: `translateX(${von.x}px) scaleX(${r(von.breite / b)})` },
    { transform: `translateX(${links}px) scaleX(${r((rechts - links) / b)})`, offset: 0.45 },
    { transform: `translateX(${nach.x}px) scaleX(1)` },
  ];
}
