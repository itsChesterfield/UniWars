"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { GoldRing } from "@/components/bewegung/gold-fuellung";
import { Icon } from "@/components/nav-icon";
import type { Schritt } from "@/lib/lernraum-schritt";

export type Raum = {
  fachId: string;
  name: string;
  farbe: string | null;
  stand: number;
  unter: string;
  schritt: Schritt;
  inhalt: { a: string; b: string }[];
};

/**
 * Lernraum „jedes Fach ein Raum“ (Aufgabe 14): je Fach ein Ring (Lernstand) und genau ein nächster Schritt.
 * Ein Klick öffnet den Raum mit seinem Inhalt, die anderen treten zurück.
 */
export function LernRaeume({ raeume }: { raeume: Raum[] }) {
  const [offen, setOffen] = useState<string | null>(null);
  return (
    <ul className="lr-raeume" data-offen={offen ? "ja" : undefined}>
      {raeume.map((r) => {
        const auf = offen === r.fachId;
        const inhaltId = `lr-raum-${r.fachId}`;
        return (
          <li key={r.fachId} className={`lr-raum${auf ? " auf" : ""}`} style={{ "--c": r.farbe ?? "var(--text-3)" } as CSSProperties}>
            <button type="button" className="lr-raum-kopf" aria-expanded={auf} aria-controls={inhaltId} onClick={() => setOffen(auf ? null : r.fachId)}>
              <GoldRing wert={r.stand} groesse={56} staerke={4} einfuellen label={`Lernstand ${Math.round(r.stand * 100)} Prozent`}>
                <span className="zahl lr-raum-prozent">{Math.round(r.stand * 100)}</span>
              </GoldRing>
              <span className="lr-raum-name">
                <span>{r.name}</span>
                <small>{r.unter}</small>
              </span>
              <Icon name={auf ? "hoch" : "runter"} groesse={18} className="lr-raum-pfeil" />
            </button>
            <div className="lr-raum-schritt">
              <span className="lr-raum-schritt-titel">Nächster Schritt</span>
              <p>{r.schritt.satz}</p>
              <Link href={r.schritt.href} className="knopf neben klein">
                {r.schritt.knopf}
              </Link>
            </div>
            {auf && (
              <div id={inhaltId} className="lr-raum-inhalt">
                <dl>
                  {r.inhalt.map((i) => (
                    <div key={i.a}>
                      <dt>{i.a}</dt>
                      <dd>{i.b}</dd>
                    </div>
                  ))}
                </dl>
                <Link href={`/lernraum/${r.fachId}`} className="knopf leise klein">
                  Raum betreten
                  <Icon name="pfeil-rechts" groesse={16} />
                </Link>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
