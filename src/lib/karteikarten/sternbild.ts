/**
 * Karteikarten als Sternbild (Aufgabe 15, Entwurf E). Reine Funktionen, getestet in sternbild.test.ts.
 *
 * Regeln (Didi 2.12.):
 * - Ein Stern pro Karte; ab MAX_STERNE Karten fasst ein Stern mehrere Karten zusammen.
 * - Die Lage folgt einem festen Hash der Karten-ID. Karten werden nach Erstelldatum gesetzt,
 *   jede neue Karte setzt sich an einen vorhandenen Stern an: das Bild wächst und springt nicht.
 * - Linien sind der kürzeste Baum über alle Sterne (keine Kreuzungen, keine Kreise).
 * - Helligkeit aus dem Lernstand; ein Stern mit mehreren Karten zeigt den schwächsten Stand.
 */
import { reife, willNichtSitzen, type Reife } from "./wiederholung.ts";

export const MAX_STERNE = 30;

export type SternKarte = {
  id: string;
  erstellt_am: string;
  intervall_tage: number;
  zuletzt_gelernt: string | null;
  naechste_abfrage: string;
  /** Wie oft vergessen (für „will nicht sitzen“), fehlt in älteren Abfragen */
  fehler?: number;
};

export type Stern = {
  x: number;
  y: number;
  /** IDs der Karten, die dieser Stern zeigt (meist genau eine) */
  karten: string[];
  reife: Reife;
  faellig: boolean;
};

export type Sternbild = {
  sterne: Stern[];
  /** Kanten als Paare von Stern-Indizes */
  kanten: [number, number][];
  /** Ausdehnung der Sterne (ohne Rand) */
  rahmen: { x: number; y: number; b: number; h: number };
};

/** Kleiner fester Hash (FNV-1a mit Durchmischung) auf 0 bis 1: dieselbe Karte landet immer am selben Platz. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const RANG: Record<Reife, number> = { neu: 0, lernen: 1, jung: 2, sicher: 3 };
export const reifeRang = (r: Reife) => RANG[r];

/** Abstand zweier Sterne in Einheiten des Bildes */
const MIN_ABSTAND = 22;

/**
 * Lage der Sterne für Karten in fester Reihenfolge (nach Erstelldatum, dann ID).
 * Stern 0 sitzt im Ursprung; jeder weitere setzt sich an einen der vorhandenen, gewählt über den Hash seiner Karte.
 */
function lagen(ids: string[]): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  ids.forEach((id, i) => {
    if (i === 0) {
      pts.push({ x: 0, y: 0 });
      return;
    }
    let gesetzt: { x: number; y: number } | null = null;
    for (let versuch = 0; versuch < 16 && !gesetzt; versuch++) {
      const an = pts[Math.floor(hash(`${id}:a${versuch}`) * pts.length)];
      const winkel = hash(`${id}:w${versuch}`) * Math.PI * 2;
      const weite = 24 + hash(`${id}:d${versuch}`) * 18;
      // breiter als hoch: Sternbilder passen in waagerechte Flächen
      const p = { x: an.x + Math.cos(winkel) * weite * 1.5, y: an.y + Math.sin(winkel) * weite * 0.8 };
      if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > MIN_ABSTAND)) gesetzt = p;
    }
    const letzter = pts[pts.length - 1];
    pts.push(gesetzt ?? { x: letzter.x + MIN_ABSTAND + 4, y: letzter.y });
  });
  return pts;
}

/** Kürzester Baum (Prim) über die Punkte: verbindet alle, ohne Kreise; in der Ebene ohne Kreuzungen. */
export function kuerzesterBaum(pts: { x: number; y: number }[]): [number, number][] {
  if (pts.length < 2) return [];
  const drin = new Array<boolean>(pts.length).fill(false);
  const abstand = new Array<number>(pts.length).fill(Infinity);
  const von = new Array<number>(pts.length).fill(-1);
  const kanten: [number, number][] = [];
  abstand[0] = 0;
  for (let n = 0; n < pts.length; n++) {
    let best = -1;
    for (let i = 0; i < pts.length; i++) if (!drin[i] && (best < 0 || abstand[i] < abstand[best])) best = i;
    drin[best] = true;
    if (von[best] >= 0) kanten.push([von[best], best]);
    for (let j = 0; j < pts.length; j++) {
      if (drin[j]) continue;
      const d = Math.hypot(pts[best].x - pts[j].x, pts[best].y - pts[j].y);
      if (d < abstand[j]) {
        abstand[j] = d;
        von[j] = best;
      }
    }
  }
  return kanten;
}

/** Feste Reihenfolge der Karten: älteste zuerst, bei gleicher Zeit nach ID. */
export function reihenfolge<T extends { id: string; erstellt_am: string }>(karten: readonly T[]): T[] {
  return [...karten].sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am) || a.id.localeCompare(b.id));
}

/**
 * Sternbild eines Stapels. `jetzt` bestimmt, was fällig ist.
 * Die ersten MAX_STERNE Karten bekommen je einen Stern; jede weitere Karte gehört fest zu einem davon (Hash).
 */
export function sternbild(karten: readonly SternKarte[], jetzt: Date = new Date()): Sternbild {
  const sortiert = reihenfolge(karten);
  const eigene = sortiert.slice(0, MAX_STERNE);
  const pts = lagen(eigene.map((k) => k.id));
  const gruppen: SternKarte[][] = eigene.map((k) => [k]);
  for (const k of sortiert.slice(MAX_STERNE)) gruppen[Math.floor(hash(`${k.id}:stern`) * MAX_STERNE)].push(k);

  const t = jetzt.getTime();
  const sterne: Stern[] = pts.map((p, i) => {
    const g = gruppen[i];
    const schwaechste = g.map((k) => reife(k)).reduce((a, b) => (RANG[b] < RANG[a] ? b : a));
    return {
      x: p.x,
      y: p.y,
      karten: g.map((k) => k.id),
      reife: schwaechste,
      faellig: g.some((k) => new Date(k.naechste_abfrage).getTime() <= t),
    };
  });
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const rahmen = pts.length
    ? { x: Math.min(...xs), y: Math.min(...ys), b: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
    : { x: 0, y: 0, b: 0, h: 0 };
  return { sterne, kanten: kuerzesterBaum(pts), rahmen };
}

/** Index des Sterns, zu dem eine Karte gehört (-1, wenn sie nicht im Bild ist). */
export function sternVon(bild: Sternbild, kartenId: string): number {
  return bild.sterne.findIndex((s) => s.karten.includes(kartenId));
}

/** Zahlen für die Beschriftung unter dem Sternbild */
export function stand(karten: readonly SternKarte[], jetzt: Date = new Date()) {
  const t = jetzt.getTime();
  let faellig = 0;
  let sitzt = 0;
  let neu = 0;
  let hartnaeckig = 0;
  for (const k of karten) {
    if (willNichtSitzen({ fehler: k.fehler ?? 0 })) hartnaeckig++;
    if (new Date(k.naechste_abfrage).getTime() <= t) faellig++;
    const r = reife(k);
    if (r === "sicher") sitzt++;
    else if (r === "neu") neu++;
  }
  return { anzahl: karten.length, faellig, sitzt, neu, hartnaeckig };
}
