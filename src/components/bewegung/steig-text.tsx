import { Fragment, type CSSProperties, type ReactNode } from "react";
import { zerlegen } from "@/lib/bewegung/steigen";

/**
 * Text, dessen Buchstaben aus einer Maske steigen (nur transform, siehe `.steig` in globals.css).
 * Für Screenreader steht der ganze Text einmal unsichtbar da, die einzelnen Buchstaben sind versteckt.
 * Ohne JavaScript und bei reduzierter Bewegung steht der Text sofort.
 */
export function SteigText({
  text,
  start = 0,
  schritt = 15,
  akzent,
  danach,
}: {
  text: string;
  start?: number;
  schritt?: number;
  akzent?: string[];
  /** Hängt am letzten Wort und bricht nie allein in die nächste Zeile (z. B. ein Pfeil hinter einem Link) */
  danach?: ReactNode;
}) {
  return (
    <span className="steig">
      <span className="sr-only">{text}</span>
      {zerlegen(text, start, schritt).map((w, i, alle) => (
        <Fragment key={i}>
          <span className={`steig-wort${akzent?.includes(w.text) ? " akzent" : ""}`} aria-hidden="true">
            {w.buchstaben.map((b, j) => (
              <span key={j} className="steig-z" style={{ "--d": `${b.verzoegerung}ms`, "--h": `${b.hoehe}%` } as CSSProperties}>
                {b.zeichen}
              </span>
            ))}
            {i === alle.length - 1 && danach}
          </span>
          {/* Echtes Leerzeichen: Kopieren und Übersetzen sehen Wörter statt „ProfilundKonto“ */}
          {i < alle.length - 1 && " "}
        </Fragment>
      ))}
    </span>
  );
}
