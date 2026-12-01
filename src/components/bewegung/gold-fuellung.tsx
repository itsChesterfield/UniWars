/**
 * Gemeinsame Bewegung 1 „Gold füllt sich“ (Aufgabe 14): steht für Fortschritt.
 * Als Linie (Tageslinie, Kapitelbalken) oder als Ring (Karteikarten, Fokus, Lernraum).
 * Die Linie wächst über transform (scaleX), der Ring über stroke-dashoffset; gleiche Dauer und Kurve überall
 * (--dur-spur, --ease-out). Bei reduzierter Bewegung springt der Wert, der neue Stand bleibt sichtbar.
 */
import type React from "react";

const begrenzen = (x: number) => (Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0);

type Gemeinsam = {
  /** Anteil von 0 bis 1 */
  wert: number;
  /** Vorlesbarer Text, z. B. „2 von 4 erledigt“. Ohne Text gilt die Füllung als Schmuck. */
  label?: string;
  className?: string;
};

export function GoldLinie({ wert, label, className }: Gemeinsam) {
  const w = begrenzen(wert);
  return (
    <div
      className={`gold-linie${className ? ` ${className}` : ""}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      style={{ "--wert": w } as React.CSSProperties}
    >
      <i />
    </div>
  );
}

export function GoldRing({
  wert,
  label,
  className,
  groesse = 48,
  staerke = 3,
  einfuellen = false,
  children,
}: Gemeinsam & {
  groesse?: number;
  staerke?: number;
  /** Beim ersten Erscheinen von leer bis zum Wert füllen (sonst nur bei Änderungen) */
  einfuellen?: boolean;
  children?: React.ReactNode;
}) {
  const w = begrenzen(wert);
  const r = (groesse - staerke) / 2;
  const umfang = 2 * Math.PI * r;
  return (
    <div
      className={`gold-ring${className ? ` ${className}` : ""}`}
      style={{ width: groesse, height: groesse }}
      {...(label ? { role: "img", "aria-label": label } : {})}
    >
      <svg width={groesse} height={groesse} viewBox={`0 0 ${groesse} ${groesse}`} aria-hidden="true">
        <circle className="gold-ring-spur" cx={groesse / 2} cy={groesse / 2} r={r} strokeWidth={staerke} />
        <circle
          className={`gold-ring-wert${einfuellen ? " einfuellen" : ""}`}
          style={{ "--umfang": umfang } as React.CSSProperties}
          cx={groesse / 2}
          cy={groesse / 2}
          r={r}
          strokeWidth={staerke}
          strokeDasharray={umfang}
          strokeDashoffset={umfang * (1 - w)}
        />
      </svg>
      {children ? <div className="gold-ring-mitte">{children}</div> : null}
    </div>
  );
}
