"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { HUB_ABSCHNITTE, STANDARD_HUB, hubGeaendert, hubVerschieben, hubZeigen, type HubAbschnitt, type HubWahl } from "@/lib/hub-abschnitte";
import { bewegungReduziert } from "@/lib/personalisierung-store";

/**
 * Hub anpassen (Aufgabe 16d, Leinwand „Neudesign“, Brett HubBearbeiten, auf die Abschnitte von Aufgabe 17 übertragen).
 * Im Bearbeiten-Modus trägt jeder Abschnitt einen Kopf mit „Zeigen“ und, unten, „Nach oben“ und „Nach unten“.
 * Umordnen gleitet in 240 ms (nur transform), bei reduzierter Bewegung springt es.
 */

/** Merkt sich vor dem Umordnen, wo die Abschnitte standen, und lässt sie danach von dort an ihren neuen Platz gleiten */
export function useUmordnen(reihe: string) {
  const vorher = useRef<Map<string, number> | null>(null);
  useLayoutEffect(() => {
    const alt = vorher.current;
    vorher.current = null;
    if (!alt || bewegungReduziert()) return;
    document.querySelectorAll<HTMLElement>("[data-abschnitt]").forEach((el) => {
      const y = alt.get(el.dataset.abschnitt ?? "");
      if (y === undefined) return;
      const dy = y - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    });
  }, [reihe]);
  return () => {
    const m = new Map<string, number>();
    document.querySelectorAll<HTMLElement>("[data-abschnitt]").forEach((el) => m.set(el.dataset.abschnitt ?? "", el.getBoundingClientRect().top));
    vorher.current = m;
  };
}

export function Rahmen({
  id,
  bearbeiten,
  wahl,
  setzen,
  merken,
  platz = "",
  ordnung,
  children,
}: {
  id: HubAbschnitt;
  bearbeiten: boolean;
  wahl: HubWahl;
  setzen: (w: HubWahl) => void;
  merken: () => void;
  platz?: string;
  /** Stelle in der Reihe (CSS order), nur für die beweglichen Abschnitte */
  ordnung?: number;
  children: ReactNode;
}) {
  const a = HUB_ABSCHNITTE.find((x) => x.id === id);
  const an = !wahl.aus.includes(id);
  if (!a || (!bearbeiten && !an)) return null;
  const i = wahl.reihe.indexOf(id);
  const schieben = (r: -1 | 1) => {
    merken();
    setzen(hubVerschieben(wahl, id, r));
  };
  return (
    <div className={`hub-rahmen${bearbeiten ? " bearbeiten" : ""}${an ? "" : " aus"}${platz ? ` ${platz}` : ""}`} data-abschnitt={id} style={ordnung === undefined ? undefined : { order: ordnung }}>
      {bearbeiten ? (
        <div className="hub-rahmen-kopf">
          {/* Der Abschnitt nennt sich selbst; ausgeblendet steht hier sein Name */}
          <div>
            {an ? null : <p className="hub-rahmen-name">{a.name}</p>}
            <p className="tisch-meta">{a.was}</p>
          </div>
          {a.beweglich ? (
            <>
              <button type="button" className="knopf leise klein" disabled={i <= 0} onClick={() => schieben(-1)} aria-label={`${a.name} nach oben`}>
                Nach oben
              </button>
              <button type="button" className="knopf leise klein" disabled={i < 0 || i >= wahl.reihe.length - 1} onClick={() => schieben(1)} aria-label={`${a.name} nach unten`}>
                Nach unten
              </button>
            </>
          ) : null}
          <button type="button" role="switch" aria-checked={an} className="hub-schalter" onClick={() => setzen(hubZeigen(wahl, id, !an))}>
            <span aria-hidden="true" />
            Zeigen
          </button>
        </div>
      ) : null}
      {an ? children : null}
    </div>
  );
}

export function AnpassenLeiste({ wahl, setzen, fertig }: { wahl: HubWahl; setzen: (w: HubWahl) => void; fertig: () => void }) {
  return (
    <div className="hub-anpassen-leiste" role="region" aria-labelledby="hub-anpassen-titel">
      <div>
        <h2 id="hub-anpassen-titel" className="tisch-abschnitt">
          Hub anpassen
        </h2>
        <p className="tisch-meta">Jetzt dran bleibt immer sichtbar. Die Abschnitte unten lassen sich verschieben.</p>
      </div>
      <button type="button" className="knopf leise" disabled={!hubGeaendert(wahl)} onClick={() => setzen(STANDARD_HUB)}>
        Zurücksetzen
      </button>
      <button type="button" className="knopf haupt" onClick={fertig}>
        Fertig
      </button>
    </div>
  );
}
