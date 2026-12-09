/** Vorlesen: Stimmenwahl pro Nutzer (Einstellungen). Reine Logik, ohne Next.js testbar. */

export type VorleseStimme = "WEIBLICH" | "MAENNLICH";

export const VORLESE_STIMMEN: { wert: VorleseStimme; text: string }[] = [
  { wert: "WEIBLICH", text: "Weiblich" },
  { wert: "MAENNLICH", text: "Männlich" },
];

/** Gilt, solange jemand nichts gewählt hat. */
export const STANDARD_STIMME: VorleseStimme = "MAENNLICH";

export function istVorleseStimme(wert: unknown): wert is VorleseStimme {
  return wert === "WEIBLICH" || wert === "MAENNLICH";
}

/** Wert aus der Datenbank lesen; alles Unbekannte wird zum Standard. */
export function stimmeLesen(wert: unknown): VorleseStimme {
  return istVorleseStimme(wert) ? wert : STANDARD_STIMME;
}

/**
 * Welche Stimme spricht? Sprecher 1 ist die gewählte, Sprecher 2 (Lern-Podcast) die andere.
 * Fehlt eine der beiden Stimmen in der Umgebung, spricht die vorhandene.
 */
export function stimmeFuer(
  wahl: VorleseStimme,
  sprecher: 1 | 2,
  ids: Record<VorleseStimme, string | undefined>,
): string | undefined {
  const andere: VorleseStimme = wahl === "WEIBLICH" ? "MAENNLICH" : "WEIBLICH";
  const gewuenscht = sprecher === 2 ? andere : wahl;
  const ersatz = sprecher === 2 ? wahl : andere;
  return ids[gewuenscht] ?? ids[ersatz];
}
