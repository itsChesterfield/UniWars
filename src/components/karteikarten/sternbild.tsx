"use client";

import { useId, type Ref } from "react";
import type { Sternbild as Bild } from "@/lib/karteikarten/sternbild";

/** Größe von Kern und Schein je Lernstand: Neu schwacher Punkt, Im Lernen heller, Frisch gelernt warmweiß, Sitzt golden mit Schein */
const KERN = { neu: 1.4, lernen: 1.7, jung: 2.1, sicher: 2.5 } as const;
const SCHEIN = { neu: 0, lernen: 0, jung: 7, sicher: 15 } as const;

/**
 * Zeichnet ein Sternbild (Aufgabe 15). Farben nur über Token, gesetzt im CSS (`.sb-*`).
 * `massstab` ist die größte Vergrößerung; wächst das Bild über die Fläche, wird es kleiner, nie größer.
 */
export function SternbildBild({
  bild,
  breite,
  hoehe,
  massstab = 1,
  aktuell = -1,
  label,
  klasse,
  svgRef,
  aufleuchten = null,
  hervor = [],
}: {
  bild: Bild;
  breite: number;
  hoehe: number;
  massstab?: number;
  /** Stern der Karte, die gerade dran ist: pulsierender Ring */
  aktuell?: number;
  /** Gesetzt: das Bild ist für Screenreader ein Bild mit diesem Text, sonst Schmuck */
  label?: string;
  klasse?: string;
  svgRef?: Ref<SVGSVGElement>;
  /** Stern, der gerade eine Karte aufgenommen hat: leuchtet kurz auf, je nach Bewertung schwächer oder stärker */
  aufleuchten?: { stern: number; staerke: "schwach" | "normal" | "stark" } | null;
  /** Sterne, die in dieser Runde heller geworden sind (Ende der Runde): leuchten einmal nacheinander auf */
  hervor?: number[];
}) {
  const id = useId().replace(/:/g, "");
  const rand = 18;
  const { rahmen } = bild;
  const f = Math.min(massstab, rahmen.b ? (breite - 2 * rand) / rahmen.b : massstab, rahmen.h ? (hoehe - 2 * rand) / rahmen.h : massstab);
  const ox = breite / 2 - (rahmen.x + rahmen.b / 2) * f;
  const oy = hoehe / 2 - (rahmen.y + rahmen.h / 2) * f;
  const P = bild.sterne.map((s) => ({ x: +(s.x * f + ox).toFixed(1), y: +(s.y * f + oy).toFixed(1) }));
  const hellSitzt = (i: number) => bild.sterne[i].reife === "sicher";

  return (
    <svg
      ref={svgRef}
      className={`sb${klasse ? ` ${klasse}` : ""}`}
      viewBox={`0 0 ${breite} ${hoehe}`}
      preserveAspectRatio="xMidYMid meet"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <radialGradient id={`${id}-gold`}>
          <stop offset="0" className="sb-schein-gold" stopOpacity=".55" />
          <stop offset=".45" className="sb-schein-gold" stopOpacity=".12" />
          <stop offset="1" className="sb-schein-gold" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-warm`}>
          <stop offset="0" className="sb-schein-warm" stopOpacity=".32" />
          <stop offset="1" className="sb-schein-warm" stopOpacity="0" />
        </radialGradient>
      </defs>
      {bild.sterne.length === 0 && <circle className="sb-kern sb-leer" cx={breite / 2} cy={hoehe / 2} r={1.6} />}
      {bild.kanten.map(([a, b]) => (
        <line key={`${a}-${b}`} className={`sb-linie${hellSitzt(a) && hellSitzt(b) ? " hell" : ""}`} x1={P[a].x} y1={P[a].y} x2={P[b].x} y2={P[b].y} />
      ))}
      {bild.sterne.map((s, i) => (
        <g
          key={s.karten[0]}
          className={`sb-stern ${s.reife}${aufleuchten?.stern === i ? ` leuchtet ${aufleuchten.staerke}` : ""}${hervor.includes(i) ? " hervor" : ""}`}
          data-stern={i}
          style={{ transformOrigin: `${P[i].x}px ${P[i].y}px`, ...(hervor.includes(i) ? { animationDelay: `${hervor.indexOf(i) * 90 + 300}ms` } : {}) }}
        >
          {SCHEIN[s.reife] > 0 && <circle className="sb-schein" cx={P[i].x} cy={P[i].y} r={SCHEIN[s.reife]} fill={`url(#${id}-${s.reife === "sicher" ? "gold" : "warm"})`} />}
          <circle className="sb-kern" cx={P[i].x} cy={P[i].y} r={KERN[s.reife]} />
          {s.faellig && i !== aktuell && <circle className="sb-faellig" cx={P[i].x} cy={P[i].y} r={5.5} />}
          {i === aktuell && <circle className="sb-aktuell" cx={P[i].x} cy={P[i].y} r={9} />}
        </g>
      ))}
    </svg>
  );
}
