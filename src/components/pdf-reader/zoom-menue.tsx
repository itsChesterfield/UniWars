"use client";

import { useEffect, useRef, useState } from "react";

export type ZoomWahl = "auto" | "breite" | "seite" | number;

const NAMEN: Record<"auto" | "breite" | "seite", string> = { auto: "Automatisch", breite: "Seitenbreite", seite: "Ganze Seite" };

function beschriftung(w: ZoomWahl): string {
  return typeof w === "number" ? `${Math.round(w * 100)} %` : NAMEN[w];
}

/**
 * Zoom-Auswahl im Design der App statt des nativen `select` (FEA-180, keine Browser-Bauteile).
 * Knopf mit dem aktuellen Wert, darunter eine schwebende Ebene mit den Stufen; Pfeiltasten, Pos1, Ende, Esc.
 */
export function ZoomMenue({ wert, stufen, beiWahl }: { wert: ZoomWahl; stufen: number[]; beiWahl: (w: ZoomWahl) => void }) {
  const [offen, setOffen] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const liste = useRef<HTMLDivElement>(null);
  const eintraege: ZoomWahl[] = ["auto", "breite", "seite", ...stufen];

  useEffect(() => {
    if (!offen) return;
    // Fokus auf den gewählten Eintrag, sonst auf den ersten
    const knoepfe = [...(liste.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]") ?? [])];
    (knoepfe.find((k) => k.getAttribute("aria-checked") === "true") ?? knoepfe[0])?.focus();
    const draussen = (e: PointerEvent) => {
      const ziel = e.target as Node;
      if (!liste.current?.contains(ziel) && !knopf.current?.contains(ziel)) setOffen(false);
    };
    document.addEventListener("pointerdown", draussen);
    return () => document.removeEventListener("pointerdown", draussen);
  }, [offen]);

  function waehlen(w: ZoomWahl) {
    setOffen(false);
    beiWahl(w);
    knopf.current?.focus();
  }

  function taste(e: React.KeyboardEvent) {
    const knoepfe = [...(liste.current?.querySelectorAll<HTMLButtonElement>("[role=menuitemradio]") ?? [])];
    const i = knoepfe.indexOf(document.activeElement as HTMLButtonElement);
    const ziel =
      e.key === "ArrowDown" ? knoepfe[(i + 1) % knoepfe.length]
      : e.key === "ArrowUp" ? knoepfe[(i - 1 + knoepfe.length) % knoepfe.length]
      : e.key === "Home" ? knoepfe[0]
      : e.key === "End" ? knoepfe[knoepfe.length - 1]
      : null;
    if (ziel) {
      e.preventDefault();
      ziel.focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      setOffen(false);
      if (e.key === "Escape") knopf.current?.focus();
    }
  }

  return (
    <span className="pdf-zoom-wahl">
      <button
        ref={knopf}
        type="button"
        className="knopf leise klein pdf-zoom"
        aria-label={`Zoom: ${beschriftung(wert)}`}
        aria-haspopup="menu"
        aria-expanded={offen}
        onClick={() => setOffen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOffen(true);
          }
        }}
      >
        {beschriftung(wert)}
      </button>
      {offen && (
        <div ref={liste} className="pdf-zoom-liste" role="menu" aria-label="Zoom" onKeyDown={taste}>
          {eintraege.map((w, i) => (
            <button
              key={String(w)}
              type="button"
              role="menuitemradio"
              aria-checked={w === wert}
              className={i === 3 ? "ab-stufen" : undefined}
              tabIndex={-1}
              onClick={() => waehlen(w)}
            >
              {beschriftung(w)}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
