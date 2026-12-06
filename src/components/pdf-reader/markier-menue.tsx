"use client";

import { useEffect, useRef, useState } from "react";
import type { Markierung } from "@/app/(hubs)/pdf-reader/actions";
import { ZITAT_DRAG_TYP, zitatAlsText, type Zitat } from "@/lib/geteilte-ansicht";
import { Icon } from "@/components/nav-icon";

export type MenuePosition = { x: number; y: number; unten: boolean };

/** Fokus nicht wegnehmen – sonst geht die Textauswahl verloren. */
const auswahlBehalten = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault();

function stil(pos: MenuePosition): React.CSSProperties {
  const rand = 150;
  const x = typeof window === "undefined" ? pos.x : Math.min(Math.max(pos.x, rand), window.innerWidth - rand);
  return { left: x, top: pos.y };
}

/** Erscheint über ausgewähltem Text. Markierungen zeigen die Fachfarbe (Aufgabe 17, Schritt 7b). */
export function AuswahlMenue({ pos, onMarkieren, onKopieren }: { pos: MenuePosition; onMarkieren: () => void; onKopieren: () => void }) {
  return (
    <div className={`pdf-markier-menue ${pos.unten ? "unten" : ""}`} style={stil(pos)} role="toolbar" aria-label="Auswahl markieren">
      <button type="button" className="pdf-menue-knopf" onPointerDown={auswahlBehalten} onMouseDown={auswahlBehalten} onClick={onMarkieren}>
        <Icon name="markieren" groesse={16} />
        Markieren
      </button>
      <button type="button" className="pdf-menue-knopf" onPointerDown={auswahlBehalten} onMouseDown={auswahlBehalten} onClick={onKopieren}>
        Kopieren
      </button>
    </div>
  );
}

/** Erscheint beim Klick auf eine bestehende Markierung. */
export function MarkierungMenue({
  markierung,
  pos,
  onNotiz,
  onLoeschen,
  onKarte,
  onSchliessen,
}: {
  markierung: Markierung;
  pos: MenuePosition;
  onNotiz: (notiz: string) => void;
  onLoeschen: () => void;
  /** Aufgabe 14: Markierung als Karteikarte; die Notiz (falls da) wird zur Frage */
  onKarte?: (notiz: string) => void;
  onSchliessen: () => void;
}) {
  const [notizOffen, setNotizOffen] = useState(Boolean(markierung.notiz));
  const [notiz, setNotiz] = useState(markierung.notiz ?? "");
  const gespeichert = useRef((markierung.notiz ?? "").trim());
  const speichern = () => {
    if (notiz.trim() === gespeichert.current) return;
    gespeichert.current = notiz.trim();
    onNotiz(notiz);
  };
  // Menü wird durch Klick daneben geschlossen → Notiz trotzdem sichern
  const speichernRef = useRef(speichern);
  useEffect(() => {
    speichernRef.current = speichern;
  });
  useEffect(() => () => speichernRef.current(), []);

  return (
    <div
      className={`pdf-markier-menue gross ${pos.unten ? "unten" : ""}`}
      style={stil(pos)}
      role="dialog"
      aria-label="Markierung bearbeiten"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          speichern();
          onSchliessen();
        }
      }}
    >
      <div className="rowb">
        <span className="pdf-menue-knoepfe">
          <button type="button" className={`pdf-menue-knopf ${notizOffen ? "an" : ""}`} onClick={() => setNotizOffen((o) => !o)} title="Notiz" aria-label="Notiz" aria-pressed={notizOffen}>
            <Icon name="notizen" groesse={16} />
          </button>
          <button
            type="button"
            className="pdf-menue-knopf"
            title="Text kopieren"
            aria-label="Text kopieren"
            onClick={() => void navigator.clipboard?.writeText(markierung.text).catch(() => undefined)}
          >
            <Icon name="kopieren" groesse={16} />
          </button>
          <button type="button" className="pdf-menue-knopf gefahr" title="Markierung löschen" aria-label="Markierung löschen" onClick={onLoeschen}>
            <Icon name="loeschen" groesse={16} />
          </button>
        </span>
      </div>
      {onKarte && (
        <button type="button" className="knopf neben klein pdf-als-karte" onClick={() => onKarte(notiz)}>
          <Icon name="karteikarten" groesse={16} />
          Als Karteikarte
        </button>
      )}
      {notizOffen && (
        <textarea
          className="field pdf-notiz"
          autoFocus={!markierung.notiz}
          rows={3}
          maxLength={2000}
          placeholder="Notiz zu dieser Stelle …"
          value={notiz}
          onChange={(e) => setNotiz(e.target.value)}
          onBlur={speichern}
        />
      )}
    </div>
  );
}

export function MarkierungsListe({
  quelle,
  markierungen,
  seite,
  onSpringen,
  onLoeschen,
  onKopieren,
}: {
  /** Dateiname – kommt beim Ziehen in eine Notiz als Quellenangabe mit */
  quelle: string;
  markierungen: Markierung[];
  seite: number;
  onSpringen: (m: Markierung) => void;
  onLoeschen: (m: Markierung) => void;
  onKopieren: () => void;
}) {
  if (markierungen.length === 0) {
    return <p className="pdf-leer">Noch keine Markierungen. Wähle Text im PDF aus und tippe auf Markieren, oder schalte den Textmarker ein.</p>;
  }

  return (
    <>
      <div className="pdf-liste-kopf">
        <button type="button" className="pdf-menue-knopf" onClick={onKopieren} title="Alle Markierungen als Text kopieren">
          Alle kopieren
        </button>
      </div>
      <ul className="pdf-markier-liste">
        {markierungen.map((m) => (
          <li
            key={m.id}
            draggable={Boolean(m.text.trim())}
            title={m.text.trim() ? "In eine Notiz ziehen, um die Stelle als Zitat einzufügen" : undefined}
            onDragStart={(e) => {
              // Geteilte Ansicht: Markierung in den Notizen-Hub ziehen
              const zitat: Zitat = { text: m.text, quelle, seite: m.seite, notiz: m.notiz };
              e.dataTransfer.setData(ZITAT_DRAG_TYP, JSON.stringify(zitat));
              e.dataTransfer.setData("text/plain", zitatAlsText(zitat));
              e.dataTransfer.effectAllowed = "copy";
            }}
          >
            <button type="button" className={m.seite === seite ? "aktiv" : ""} onClick={() => onSpringen(m)}>
              <span className="pdf-markier-seite">S. {m.seite}</span>
              <span className="pdf-markier-text">{m.text.trim() || "(ohne Text)"}</span>
              {m.notiz && (
                <span className="pdf-markier-notiz">
                  <Icon name="notizen" groesse={12} />
                  {m.notiz}
                </span>
              )}
            </button>
            <button type="button" className="pdf-markier-weg" aria-label="Markierung löschen" title="Löschen" onClick={() => onLoeschen(m)}>
              <Icon name="schliessen" groesse={14} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
