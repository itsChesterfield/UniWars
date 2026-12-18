/**
 * FEA-140: Mehrfach-Löschen in Listen. Nur Regeln, der Ablauf steckt in `lib/hubs/use-loeschen.ts`.
 * Gelöschte Einträge verschwinden sofort (ausgeblendet), die Liste wird erst aufgefrischt,
 * wenn keine Löschung mehr läuft. So kommt kein Eintrag zurück, während andere noch gelöscht werden.
 */

export type LoeschStand = {
  /** Sofort ausgeblendete Einträge (laufend oder erfolgreich gelöscht) */
  ausgeblendet: ReadonlySet<string>;
  /** Löschungen, die noch auf den Server warten */
  offen: number;
  /** Erfolgreiche Löschungen seit dem letzten Auffrischen */
  erfolgreich: number;
  /** Erfolgreich gelöscht, aber noch nicht in den Serverdaten bestätigt (siehe `loeschenAbgleichen`) */
  geloescht: ReadonlySet<string>;
};

export const LOESCH_START: LoeschStand = { ausgeblendet: new Set(), offen: 0, erfolgreich: 0, geloescht: new Set() };

/** Eine Löschung beginnt: Eintrag ausblenden, offene Löschungen zählen */
export function loeschenBeginnt(stand: LoeschStand, id: string): LoeschStand {
  const ausgeblendet = new Set(stand.ausgeblendet);
  ausgeblendet.add(id);
  return { ...stand, ausgeblendet, offen: stand.offen + 1 };
}

/**
 * Eine Löschung ist fertig. Schlägt sie fehl, erscheint der Eintrag wieder.
 * `auffrischen` ist wahr, wenn es die letzte offene Löschung war und seit dem letzten Auffrischen
 * mindestens eine geklappt hat. Danach beginnt die Zählung von vorn.
 */
export function loeschenFertig(stand: LoeschStand, id: string, geklappt: boolean): { stand: LoeschStand; auffrischen: boolean } {
  const ausgeblendet = new Set(stand.ausgeblendet);
  const geloescht = new Set(stand.geloescht);
  if (geklappt) geloescht.add(id);
  else ausgeblendet.delete(id);
  const offen = Math.max(0, stand.offen - 1);
  const erfolgreich = stand.erfolgreich + (geklappt ? 1 : 0);
  const auffrischen = offen === 0 && erfolgreich > 0;
  return { stand: { ausgeblendet, offen, erfolgreich: auffrischen ? 0 : erfolgreich, geloescht }, auffrischen };
}

/**
 * Abgleich mit frischen Serverdaten: Fehlt ein erfolgreich gelöschter Eintrag dort, ist die Löschung bestätigt
 * und er muss nicht mehr ausgeblendet werden. Taucht er später wieder auf (im Papierkorb wiederhergestellt),
 * wird er wieder angezeigt. Ändert sich nichts, kommt derselbe Stand zurück.
 */
export function loeschenAbgleichen(stand: LoeschStand, vorhanden: Iterable<string>): LoeschStand {
  if (!stand.geloescht.size) return stand;
  const da = new Set(vorhanden);
  const bestaetigt = [...stand.geloescht].filter((id) => !da.has(id));
  if (!bestaetigt.length) return stand;
  const ausgeblendet = new Set(stand.ausgeblendet);
  const geloescht = new Set(stand.geloescht);
  for (const id of bestaetigt) {
    ausgeblendet.delete(id);
    geloescht.delete(id);
  }
  return { ...stand, ausgeblendet, geloescht };
}

/** Die Liste ohne ausgeblendete Einträge; ist nichts ausgeblendet, dieselbe Liste (bleibt für useMemo gleich) */
export function ohneAusgeblendete<T>(liste: T[], ausgeblendet: ReadonlySet<string>, schluessel: (e: T) => string): T[] {
  return ausgeblendet.size ? liste.filter((e) => !ausgeblendet.has(schluessel(e))) : liste;
}
