"use client";

import { useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";

export type Segment = {
  key: string;
  label: string;
  content: ReactNode;
};

/**
 * Design B3: Abschnitt mit Umschalter (Segment) statt Karte. Titel als h2; `titelVerstecken`, wenn
 * der Seitenkopf denselben Namen schon trägt (der Titel bleibt für Screenreader und Analyse).
 */
export function SegmentedCard({
  title,
  titelVerstecken = false,
  subtitle,
  segments,
  className,
  banner,
  aktion,
  startSegment,
  startSchmal,
}: {
  title: string;
  titelVerstecken?: boolean;
  subtitle?: ReactNode;
  segments: Segment[];
  className?: string;
  banner?: ReactNode;
  aktion?: ReactNode;
  startSegment?: string;
  /** Ansicht für schmale Bildschirme (Handy), solange nichts gewählt ist; z. B. „Heute“ statt einer engen Woche */
  startSchmal?: string;
}) {
  const [gewaehlt, setActive] = useState<string | undefined>(undefined);
  const start = startSegment ?? segments[0]?.key;
  // Solange nichts gewählt ist und das Handy eine andere Startansicht hat, liefern wir beide aus und
  // entscheiden per CSS nach Breite. So springt beim Laden nichts (Prüfung Max 12.12.).
  const nachBreite = !gewaehlt && !!startSchmal && startSchmal !== start && segments.some((s) => s.key === startSchmal);
  const active = gewaehlt ?? start;
  const aktiv = segments.find((s) => s.key === active) ?? segments[0];
  const schmalSegment = nachBreite ? segments.find((s) => s.key === startSchmal) : undefined;

  return (
    <section className={`segmentkarte ${className ?? ""}`}>
      <div className="segmentkarte-kopf">
        <div className="segmentkarte-titel">
          <h2 className={titelVerstecken ? "vh" : "abschnitt-titel"}>{title}</h2>
          {subtitle && <span className="segmentkarte-untertitel">{subtitle}</span>}
        </div>
        <div className="segmentkarte-rechts">
          {aktion}
          {segments.length > 1 && (
            <div className="segment" role="group" aria-label={`${title}: Ansicht`}>
              {segments.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={nachBreite ? undefined : s.key === aktiv?.key}
                  data-start={nachBreite ? (s.key === aktiv?.key ? "breit" : s.key === startSchmal ? "schmal" : undefined) : undefined}
                  onClick={() => {
                    if (s.key !== aktiv?.key) track("segment_gewechselt", { karte: title, segment: s.key });
                    setActive(s.key);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {banner}
      {schmalSegment ? (
        <>
          <div className="segmentkarte-inhalt seg-nur-breit">{aktiv?.content}</div>
          <div className="segmentkarte-inhalt seg-nur-schmal">{schmalSegment.content}</div>
        </>
      ) : (
        <div className="segmentkarte-inhalt">{aktiv?.content}</div>
      )}
    </section>
  );
}
