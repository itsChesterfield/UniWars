"use client";

import { useEffect, useRef, useState } from "react";
import { karteAnlegen, karteBearbeiten } from "@/app/(hubs)/karteikarten/actions";
import { KartenFormular } from "@/components/karteikarten/karten-formular";
import { meldung } from "@/components/meldung";
import { fehlerMelden, track } from "@/lib/analytics";

/**
 * „Karte verbessern“ für Karten, die nicht sitzen wollen (Aufgabe 15): umformulieren oder auf zwei Karten teilen.
 * Umformulieren ändert diese Karte; Teilen legt eine zweite Karte im selben Stapel an und kürzt diese hier.
 */
export function KarteVerbessern({
  karte,
  onGeaendert,
  onSchliessen,
}: {
  karte: { id: string; stapel_id: string; vorderseite: string; rueckseite: string; fehler: number };
  onGeaendert: (vorderseite: string, rueckseite: string) => void;
  onSchliessen: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [art, setArt] = useState<"umformulieren" | "teilen">("umformulieren");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="formular-dialog kk-verbessern"
      aria-labelledby="kk-verbessern-titel"
      onCancel={(e) => {
        e.preventDefault();
        onSchliessen();
      }}
    >
      <h3 id="kk-verbessern-titel">Karte verbessern</h3>
      <p className="kk-verbessern-text">
        {karte.fehler}-mal vergessen. Meist hilft eins von beidem: die Frage enger stellen oder den Inhalt auf zwei Karten verteilen.
      </p>
      <span className="segment" role="group" aria-label="Wie verbessern?">
        <button type="button" aria-pressed={art === "umformulieren"} onClick={() => setArt("umformulieren")}>
          Umformulieren
        </button>
        <button type="button" aria-pressed={art === "teilen"} onClick={() => setArt("teilen")}>
          Teilen
        </button>
      </span>
      {art === "umformulieren" ? (
        <KartenFormular
          key="umformulieren"
          startVorderseite={karte.vorderseite}
          startRueckseite={karte.rueckseite}
          mitNaechste={false}
          onAbbrechen={onSchliessen}
          onSpeichern={async (v, r) => {
            try {
              await karteBearbeiten(karte.id, v, r);
            } catch (err) {
              fehlerMelden(err, { ort: "kk_verbessern" });
              throw err;
            }
            track("kk_karte_verbessert", { art: "umformulieren", fehler: karte.fehler });
            onGeaendert(v, r);
            onSchliessen();
          }}
        />
      ) : (
        <>
          <p className="kk-verbessern-text">Schreib den zweiten Teil als eigene Karte. Sie kommt in denselben Stapel und ist ab sofort fällig.</p>
          <KartenFormular
            key="teilen"
            mitNaechste={false}
            onAbbrechen={onSchliessen}
            onSpeichern={async (v, r) => {
              try {
                await karteAnlegen(karte.stapel_id, v, r);
              } catch (err) {
                fehlerMelden(err, { ort: "kk_teilen" });
                throw err;
              }
              track("kk_karte_verbessert", { art: "teilen", fehler: karte.fehler });
              meldung("Zweite Karte angelegt.", "hinweis");
              onSchliessen();
            }}
          />
        </>
      )}
    </dialog>
  );
}
