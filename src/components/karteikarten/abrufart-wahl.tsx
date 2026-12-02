"use client";

import { useRef, type KeyboardEvent } from "react";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { ABRUFARTEN, abrufartSchluessel, istAbrufart, STANDARD_ABRUFART, type Abrufart } from "@/lib/karteikarten/abruf";
import { track } from "@/lib/analytics";

/** Gewählte Abrufart eines Stapels (im Browser gespeichert, Standard Umdrehen) */
export function useAbrufart(stapelId: string): Abrufart {
  const wert = useBrowserWert(abrufartSchluessel(stapelId), STANDARD_ABRUFART);
  return istAbrufart(wert) ? wert : STANDARD_ABRUFART;
}

export function abrufartSetzen(stapelId: string, art: Abrufart) {
  browserWertSchreiben(abrufartSchluessel(stapelId), art === STANDARD_ABRUFART ? null : art);
  track("kk_abrufart_gewaehlt", { art });
}

/**
 * Abrufart als Gruppe von Auswahlpunkten (Seitenpanel im Himmel, Stapelansicht).
 * Eigenes Bauteil statt Browser-Radios; Pfeiltasten wechseln wie bei Radios. Der Erklärsatz steht nur bei der gewählten Art.
 */
export function AbrufartWahl({ stapelId, titelId }: { stapelId: string; titelId: string }) {
  const art = useAbrufart(stapelId);
  const gruppe = useRef<HTMLDivElement>(null);

  function taste(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const schritt = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!schritt) return;
    e.preventDefault();
    const neu = ABRUFARTEN[(i + schritt + ABRUFARTEN.length) % ABRUFARTEN.length];
    abrufartSetzen(stapelId, neu.wert);
    gruppe.current?.querySelector<HTMLButtonElement>(`[data-art="${neu.wert}"]`)?.focus();
  }

  return (
    <div className="kk-abrufart" role="radiogroup" aria-labelledby={titelId} ref={gruppe}>
      {ABRUFARTEN.map((a, i) => (
        <button
          key={a.wert}
          type="button"
          role="radio"
          data-art={a.wert}
          aria-checked={art === a.wert}
          tabIndex={art === a.wert ? 0 : -1}
          className="kk-abrufart-punkt"
          onClick={() => abrufartSetzen(stapelId, a.wert)}
          onKeyDown={(e) => taste(e, i)}
        >
          <span className="kk-abrufart-kreis" aria-hidden />
          <span className="kk-abrufart-name">
            {a.name}
            {a.wert === STANDARD_ABRUFART && <span className="kk-abrufart-standard"> Standard</span>}
          </span>
          {art === a.wert && <span className="kk-abrufart-text">{a.text}</span>}
        </button>
      ))}
    </div>
  );
}

/** Kurzform als Menü (Kopf der Lernrunde): „Abfragen mit Umdrehen“ */
export function AbrufartMenue({ stapelId }: { stapelId: string }) {
  const art = useAbrufart(stapelId);
  const name = ABRUFARTEN.find((a) => a.wert === art)?.name ?? "Umdrehen";
  return (
    <DreiPunkteMenue
      label={`Abfragen mit ${name}, ändern`}
      knopfInhalt={
        <>
          <span className="kk-abrufart-vor">Abfragen mit</span> {name}
        </>
      }
      klasse="kk-abrufart-menue"
      punkte={ABRUFARTEN.map((a) => ({ label: a.name, gewaehlt: art === a.wert, onClick: () => abrufartSetzen(stapelId, a.wert) }))}
    />
  );
}
