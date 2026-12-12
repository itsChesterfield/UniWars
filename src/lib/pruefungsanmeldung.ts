/** Die Anmeldung ist ein eigener Arbeitsschritt vor der Prüfung. */
export function istPruefungsanmeldung(titel: string): boolean {
  return /(?:pr(?:ü|ue)fung|klausur)s?[- ]?(?:an|ab)meldung|(?:pr(?:ü|ue)fung|klausur)\b.*\b(?:an|ab)melden\b|\b(?:an|ab)meldung\s+(?:zur|von der|für die)\s+(?:pr(?:ü|ue)fung|klausur)/i.test(titel);
}
