"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon } from "@/components/nav-icon";
import type { IconName } from "@/lib/icons";

export type MenuePunkt = {
  label: string;
  onClick: () => void;
  gefahr?: boolean;
  icon?: IconName;
  /** Gesetzt: Auswahl aus einer Gruppe (menuitemradio), true markiert die gewählte */
  gewaehlt?: boolean;
  /** Farbpunkt vor dem Text, z. B. die Farbe eines Fachs */
  farbe?: string | null;
};

const EINTRAEGE = "[role=menuitem], [role=menuitemradio]";

/**
 * Design B3: Symbolknopf „Mehr“ mit Menü. Das Menü ist ein modaler Dialog am Knopf:
 * Klick daneben oder Escape schließt, der Rest der Seite ist solange nicht bedienbar (auch nicht halb verdeckt).
 */
export function DreiPunkteMenue({
  punkte,
  label = "Weitere Aktionen",
  knopfText,
  knopfInhalt,
  knopfAn = false,
  klasse,
}: {
  punkte: MenuePunkt[];
  label?: string;
  /** Statt des Symbols ein leiser Knopf mit Text (z. B. „Exportieren“) */
  knopfText?: string;
  /** Eigener Inhalt des Knopfs (vor dem Pfeil), z. B. Farbpunkt und Name des gewählten Fachs */
  knopfInhalt?: ReactNode;
  /** Knopf im Akzent getönt, solange eine Auswahl wirkt */
  knopfAn?: boolean;
  klasse?: string;
}) {
  const mitText = knopfText !== undefined || knopfInhalt !== undefined;
  const [offen, setOffen] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    const k = knopf.current;
    if (!offen || !d || !k) return;
    d.showModal();
    // am Knopf ausrichten, rechtsbündig; reicht der Platz unten nicht, nach oben öffnen
    const r = k.getBoundingClientRect();
    d.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
    if (window.innerHeight - r.bottom < d.offsetHeight + 16) {
      d.style.top = "";
      d.style.bottom = `${window.innerHeight - r.top + 4}px`;
    } else {
      d.style.bottom = "";
      d.style.top = `${r.bottom + 4}px`;
    }
    (d.querySelector<HTMLButtonElement>("[aria-checked=true]") ?? d.querySelector<HTMLButtonElement>(EINTRAEGE))?.focus();
  }, [offen]);

  function schliessen() {
    dialog.current?.close();
    setOffen(false);
    knopf.current?.focus();
  }

  function tasten(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const liste = [...(dialog.current?.querySelectorAll<HTMLButtonElement>(EINTRAEGE) ?? [])];
    const i = liste.indexOf(document.activeElement as HTMLButtonElement);
    const n = e.key === "Home" ? 0 : e.key === "End" ? liste.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + liste.length) % liste.length;
    liste[n]?.focus();
  }

  return (
    <span className={`drei-punkte${klasse ? ` ${klasse}` : ""}`}>
      <button
        ref={knopf}
        type="button"
        className={`knopf leise klein${mitText ? "" : " nur-symbol"}${knopfAn ? " an" : ""}`}
        aria-label={mitText ? undefined : label}
        title={mitText ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={offen}
        onClick={(e) => {
          e.stopPropagation();
          setOffen(true);
        }}
      >
        {mitText ? (
          <>
            {knopfInhalt ?? knopfText}
            <Icon name="runter" groesse={16} />
          </>
        ) : (
          <Icon name="mehr" groesse={18} />
        )}
      </button>
      {offen && (
        <dialog
          ref={dialog}
          className="drei-punkte-menue"
          aria-label={label}
          onCancel={(e) => {
            e.preventDefault();
            schliessen();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === dialog.current) schliessen();
          }}
        >
          <div role="menu" aria-label={label} onKeyDown={tasten}>
            {punkte.map((p) => (
              <button
                key={p.label}
                type="button"
                role={p.gewaehlt === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={p.gewaehlt}
                className={p.gefahr ? "gefahr" : undefined}
                onClick={() => {
                  schliessen();
                  p.onClick();
                }}
              >
                {p.gewaehlt !== undefined && <span className="menue-haken">{p.gewaehlt && <Icon name="haken" groesse={15} />}</span>}
                {p.farbe !== undefined && <i className="menue-farbe" style={{ "--c": p.farbe ?? "var(--text-3)" } as CSSProperties} aria-hidden />}
                {p.icon && <Icon name={p.icon} groesse={15} />}
                <span className="menue-text">{p.label}</span>
              </button>
            ))}
          </div>
        </dialog>
      )}
    </span>
  );
}
