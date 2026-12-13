import type { ReactNode } from "react";

/**
 * Inhalt für Knöpfe und Links, die irgendwohin führen. Früher mit gleitendem Pfeil (wie bei Mistral);
 * seit dem Aufräumen am 11.12. nur noch der Text: kein „→“ an Knopf- und Linktexten (Designregeln §10).
 * Die Komponente bleibt, damit die Aufrufer unverändert bleiben.
 */
export function PfeilText({ children }: { children: ReactNode }) {
  return <span className="pfeil-wort">{children}</span>;
}
