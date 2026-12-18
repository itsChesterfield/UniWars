/**
 * ALL-08: Was nach einem fehlgeschlagenen Speichern zurück in die Warteschlange darf.
 * Nur Felder, die seit diesem Versuch weder neu eingegeben noch in einem späteren Versuch mitgeschickt wurden;
 * sonst würde die Wiederholung den älteren Stand über einen neueren schreiben.
 */
export function fehlgeschlagenZurueck<T extends object>(
  daten: Partial<T>,
  nr: number,
  letzterVersuch: ReadonlyMap<string, number>,
  ausstehend: Partial<T>,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(daten).filter(([k]) => letzterVersuch.get(k) === nr && !(k in ausstehend)),
  ) as Partial<T>;
}
