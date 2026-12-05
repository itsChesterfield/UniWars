import type { ReactNode } from "react";
import Link from "next/link";
import { SteigText } from "@/components/bewegung/steig-text";
import { Icon } from "@/components/nav-icon";
import { zahlSatz } from "@/lib/bereichskopf";

export type Lage = {
  /** Ein Satz, was in diesem Bereich gerade zählt, z. B. „Heute dran: Testgütekriterien.“ */
  text: string;
  /** Früher Wörter in der Akzentfarbe; seit Aufgabe 16e steht Gold nur an Hauptknopf, Fortschritt und Jetzt */
  betont?: string[];
  /** Gesetzt: der Satz ist ein Link dorthin („Zuletzt bearbeitet: X.“ öffnet X, Testbefund 1.12.) */
  href?: string;
};

/**
 * Kopf aller Bereiche nach der Vorlage „Aufgaben“ (Aufgabe 16e, Leinwand „Neudesign“): in einer Zeile links der Titel
 * (34 px) mit dem Satz zum Stand darunter, rechts Fach-Menü und Hauptknopf, unten bündig, darunter eine Trennlinie.
 * Die Zahl steht im Satz („3 Karten fällig heute.“), nie als Plakat (Befund B1). Eine Zahl nur, wenn sie etwas aussagt.
 */
export function Bereichskopf({
  titel,
  untertitel,
  zahl,
  einheit,
  lage,
  aktionen,
}: {
  titel: string;
  untertitel?: string;
  /** Zahl, die etwas aussagt, z. B. fällige Karten; steht vorn im Satz zum Stand */
  zahl?: number | string | null;
  /** Rest des Satzes nach der Zahl, z. B. „Karten fällig heute“ */
  einheit?: string;
  lage?: Lage | null;
  aktionen?: ReactNode;
}) {
  const mitZahl = zahl !== undefined && zahl !== null;
  return (
    <header className="bk">
      <div className="bk-text">
        <h1 className="bk-titel">
          <SteigText text={titel} schritt={22} />
        </h1>
        {(mitZahl || lage) && (
          <p className="bk-lage">
            {mitZahl && <span className="bk-zahlsatz">{zahlSatz(zahl, einheit ?? "")} </span>}
            {lage?.href ? (
              <Link href={lage.href} className="bk-lage-link">
                {lage.text}
                <Icon name="pfeil-rechts" groesse={16} />
              </Link>
            ) : (
              lage?.text
            )}
          </p>
        )}
        {/* Der erklärende Satz nur, solange der Bereich noch nichts zu sagen hat (Aufgabe 4, A2) */}
        {untertitel && !lage && !mitZahl && <p className="bk-unter">{untertitel}</p>}
      </div>
      {aktionen && <div className="bk-aktionen">{aktionen}</div>}
    </header>
  );
}

/** Kurzer Titel für den Lage-Satz: lange Namen werden gekürzt, damit der Satz eine Zeile bleibt. */
export function kurzTitel(titel: string, max = 42): string {
  const t = titel.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
