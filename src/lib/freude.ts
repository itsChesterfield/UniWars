/**
 * Freude-Momente (Aufgabe 17, Entwurf6System): immer gleich, nie zufällig, am Ende von Arbeit.
 * Hier stehen nur die Regeln; Ablauf und Bewegung in `components/hub/freude.tsx` und `globals.css`.
 */

/** Ablauf „Aufgabe erledigt“ in ms: Kästchen 120, Haken 160, stehen 800, ausgleiten 200, dann Rückgängig am Ort */
export const ERLEDIGT = { fuellen: 120, haken: 160, stehen: 800, gleiten: 200, rueckgaengig: 7000 } as const;
/** „Abgabe raus“: die goldene Restzeit hält so lange an, bevor sie zum Satz wird */
export const ABGABE_HALT = 300;

/** „2 Std. 9 Min.“, „45 Min.“, „3 Std.“; ohne Sekunden, auch in der letzten Stunde (es tickt nichts mehr) */
export function dauerText(ms: number): string {
  const min = Math.floor(ms / 60_000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} Min.`;
  return m ? `${h} Std. ${m} Min.` : `${h} Std.`;
}

/** Satz nach „Als abgegeben markieren“ oder „Erledigt“: was jetzt gilt und wie viel Luft blieb */
export function abgabeSatz(faellig: string, jetzt: Date, abgabe: boolean): string {
  const was = abgabe ? "Als abgegeben markiert" : "Erledigt";
  const ms = new Date(faellig).getTime() - jetzt.getTime();
  if (ms <= 0) return `${was}, nach der Frist.`;
  if (ms < 60_000) return `${was}, kurz vor der Frist.`;
  return `${was}, ${dauerText(ms)} vor der Frist.`;
}

/**
 * Freier Abend: ab 16 Uhr, wenn heute nichts mehr offen ist (kein Termin mehr, keine Frist, keine fälligen Karten).
 * Der Moment selbst kommt höchstens einmal am Tag (`abendZeigen`), die ruhige Fläche bleibt stehen.
 */
export function abendFrei(a: { stunde: number | null; termineOffen: number; fristenOffen: number; kartenFaellig: number }): boolean {
  if (a.stunde === null || a.stunde < 16 || a.stunde >= 23) return false;
  return a.termineOffen === 0 && a.fristenOffen === 0 && a.kartenFaellig === 0;
}

/** Bewegung nur, wenn der Moment heute noch nicht kam (Browser-Speicher hält das Datum) */
export const abendZeigen = (frei: boolean, gesehenAm: string, heute: string) => frei && gesehenAm !== heute;

export const ABEND_SCHLUESSEL = "universe-freier-abend";

/**
 * Zeilen mit lokal abgehakten Einträgen zusammenführen: Was der Server schon nicht mehr liefert,
 * bleibt an seiner alten Stelle stehen, bis das Rückgängig abgelaufen ist.
 */
export function mitLokalen<T extends { id: string }>(vomServer: T[], lokal: { zeile: T; index: number }[]): T[] {
  const aus = vomServer.slice();
  const fehlend = lokal.filter((l) => !aus.some((z) => z.id === l.zeile.id)).sort((a, b) => a.index - b.index);
  for (const l of fehlend) aus.splice(Math.min(l.index, aus.length), 0, l.zeile);
  return aus;
}
