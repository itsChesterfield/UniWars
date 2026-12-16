/**
 * FEA-185: Eigenes Datumsfeld statt Browser-Datumsauswahl. Lesen und Schreiben von TT.MM.JJJJ und HH:MM,
 * Monatsraster für den Kalender. Werte nach außen wie beim nativen Feld: „JJJJ-MM-TT“ bzw. „JJJJ-MM-TTTHH:MM“.
 * Rechnet nur mit Kalendertagen (UTC), damit Sommerzeit keine Tage verschiebt.
 */

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function zwei(n: number) {
  return String(n).padStart(2, "0");
}

function isoAus(j: number, m: number, t: number): string | null {
  const d = new Date(Date.UTC(j, m - 1, t));
  if (d.getUTCFullYear() !== j || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) return null;
  return `${j}-${zwei(m)}-${zwei(t)}`;
}

/** „2026-12-16“ → „16.12.2026“; Unsinn → "" */
export function datumAnzeigen(iso: string): string {
  const m = ISO.exec(iso.slice(0, 10));
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

/**
 * Liest „16.12.2026“, „16.12.26“, „16.12.“, „16.12“, „16122026“, „heute“, „morgen“, „übermorgen“.
 * Ohne Jahr gilt das Jahr von heute; mit `zukunft` das nächste Jahr, wenn der Tag schon vorbei ist.
 * Gibt „JJJJ-MM-TT“ zurück oder null.
 */
export function datumLesen(text: string, heute: string, zukunft = false): string | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  const wort = ({ heute: 0, morgen: 1, übermorgen: 2, uebermorgen: 2 } as Record<string, number>)[t];
  if (wort !== undefined) return tageVerschieben(heute, wort);
  const jahrHeute = Number(heute.slice(0, 4));
  const nurZiffern = /^(\d{2})(\d{2})(\d{4})$/.exec(t);
  if (nurZiffern) return isoAus(Number(nurZiffern[3]), Number(nurZiffern[2]), Number(nurZiffern[1]));
  const m = /^(\d{1,2})[.\-/ ](\d{1,2})\.?(?:[.\-/ ](\d{2}|\d{4}))?$/.exec(t);
  if (!m) return null;
  if (m[3] === undefined) {
    const diesesJahr = isoAus(jahrHeute, Number(m[2]), Number(m[1]));
    return zukunft && diesesJahr && diesesJahr < heute ? isoAus(jahrHeute + 1, Number(m[2]), Number(m[1])) : diesesJahr;
  }
  return isoAus(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), Number(m[2]), Number(m[1]));
}

/** Liest „9“, „930“, „0930“, „9:30“, „9.30“, „9 Uhr“ → „09:30“ bzw. „09:00“, sonst null. */
export function zeitLesen(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/\s*uhr$/, "");
  if (!t) return null;
  const m = /^(\d{1,2})(?:[:.]?(\d{2}))?$/.exec(t);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${zwei(h)}:${zwei(min)}`;
}

export function tageVerschieben(iso: string, tage: number): string {
  const m = ISO.exec(iso.slice(0, 10));
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + tage));
  return `${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`;
}

/** Wochen eines Monats ab Montag; Tage außerhalb des Monats sind null. monat 1 bis 12. */
export function monatsRaster(jahr: number, monat: number): (string | null)[][] {
  const erster = new Date(Date.UTC(jahr, monat - 1, 1));
  const versatz = (erster.getUTCDay() + 6) % 7;
  const tage = new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
  const zellen: (string | null)[] = Array.from({ length: versatz }, () => null);
  for (let t = 1; t <= tage; t++) zellen.push(`${jahr}-${zwei(monat)}-${zwei(t)}`);
  while (zellen.length % 7) zellen.push(null);
  const wochen: (string | null)[][] = [];
  for (let i = 0; i < zellen.length; i += 7) wochen.push(zellen.slice(i, i + 7));
  return wochen;
}

export const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
export const WOCHENTAGE_KURZ = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
