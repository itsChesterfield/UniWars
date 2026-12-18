"use client";

import type { Tables } from "@/lib/supabase/types";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { planBlockAendern, planBlockLoeschen } from "@/app/plan/actions";
import { UhrzeitFeld } from "@/components/datum-feld";
import { fehlerMelden } from "@/lib/analytics";
import { PLAN_RASTER_MIN, planbareTage, stundeAus } from "@/lib/tagesplan-bloecke";

const DAUERN = [15, 30, 45, 60, 90, 120, 150, 180, 240];

const tagName = (datum: string, heute: string) =>
  datum === heute
    ? "Heute"
    : new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));

/**
 * FEA-139: Ein Plan-Block zum Bearbeiten (Hub „Dein Tag“ und Kalender). Beginn, Dauer, Tag, Titel, Erledigt;
 * „Entfernen“ meldet den alten Block zurück, damit die Ansicht 7 s „Rückgängig“ anbieten kann.
 */
export function PlanBlockPanel({
  block,
  jetzt,
  schliessen,
  gespeichert,
  entfernt,
}: {
  block: Tables<"plan_block">;
  jetzt: Date;
  schliessen: () => void;
  gespeichert: (neu: Tables<"plan_block">) => void;
  entfernt: (alt: Tables<"plan_block">) => void;
}) {
  const router = useRouter();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const zurueck = useRef<HTMLElement | null>(null);
  const dauer0 = Math.max(PLAN_RASTER_MIN, Math.round((stundeAus(block.bis) - stundeAus(block.von)) * 60));
  const [titel, setTitel] = useState(block.titel);
  const [datum, setDatum] = useState(block.datum);
  const [von, setVon] = useState(block.von.slice(0, 5));
  const [dauer, setDauer] = useState(dauer0);
  const [erledigt, setErledigt] = useState(block.erledigt);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  const tage = planbareTage(jetzt);
  const heute = tage[0];
  // Ein Block von gestern bleibt bearbeitbar, sein Tag steht dann zusätzlich in der Liste
  const tagWahl = tage.includes(block.datum) ? tage : [block.datum, ...tage];
  const dauern = DAUERN.includes(dauer0) ? DAUERN : [...DAUERN, dauer0].sort((a, b) => a - b);

  useEffect(() => {
    zurueck.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  const zu = () => {
    dialog.current?.close();
    const ziel = zurueck.current;
    if (ziel?.isConnected) ziel.focus();
    schliessen();
  };

  const speichern = async () => {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await planBlockAendern(block.id, { datum, von, dauerMin: dauer, titel, erledigt });
      if (!r.ok) {
        setFehler(r.fehler);
        return;
      }
      gespeichert(r.daten);
      router.refresh();
      zu();
    } catch (e) {
      fehlerMelden(e, { ort: "plan_block_speichern" });
      setFehler("Der Block ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  };

  const entfernen = async () => {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await planBlockLoeschen(block.id);
      if (!r.ok) {
        setFehler(r.fehler);
        return;
      }
      entfernt(block);
      router.refresh();
      zu();
    } catch (e) {
      fehlerMelden(e, { ort: "plan_block_entfernen" });
      setFehler("Der Block ließ sich nicht entfernen.");
    } finally {
      setLaeuft(false);
    }
  };

  const fokus = block.aufgabe_typ && block.aufgabe_id ? `/work-station?aufgabe=${block.aufgabe_typ}:${block.aufgabe_id}` : null;

  return (
    <dialog
      ref={dialog}
      className="formular-dialog rueckfrage plan-panel"
      aria-labelledby={`${id}-titel`}
      onCancel={(e) => {
        e.preventDefault();
        zu();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void speichern();
        }}
      >
        <h2 id={`${id}-titel`} className="rueckfrage-titel">
          Plan-Block
        </h2>
        <label className="rueckfrage-feld">
          <span>Titel</span>
          <input value={titel} maxLength={200} required onChange={(e) => setTitel(e.target.value)} />
        </label>
        <div className="plan-panel-zeile">
          <label className="rueckfrage-feld">
            <span>Tag</span>
            <select value={datum} onChange={(e) => setDatum(e.target.value)}>
              {tagWahl.map((t) => (
                <option key={t} value={t}>
                  {tagName(t, heute)}
                </option>
              ))}
            </select>
          </label>
          <label className="rueckfrage-feld">
            <span>Beginn</span>
            <UhrzeitFeld value={von} onChange={setVon} required aria-label="Beginn" />
          </label>
          <label className="rueckfrage-feld">
            <span>Dauer</span>
            <select value={dauer} onChange={(e) => setDauer(Number(e.target.value))}>
              {dauern.map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m} Min.` : m % 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m / 60} Std.`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="plan-panel-haken">
          <input type="checkbox" checked={erledigt} onChange={(e) => setErledigt(e.target.checked)} />
          <span>Erledigt</span>
        </label>
        {fehler ? (
          <p className="rueckfrage-text plan-panel-fehler" role="alert">
            {fehler}
          </p>
        ) : null}
        <div className="rueckfrage-knoepfe plan-panel-knoepfe">
          <button type="button" className="knopf gefahr" disabled={laeuft} onClick={() => void entfernen()}>
            Entfernen
          </button>
          {fokus ? (
            <button
              type="button"
              className="knopf leise"
              onClick={() => {
                zu();
                router.push(fokus);
              }}
            >
              Fokus starten
            </button>
          ) : null}
          <span className="plan-panel-luft" />
          <button type="button" className="knopf leise" onClick={zu}>
            Abbrechen
          </button>
          <button type="submit" className="knopf haupt" disabled={laeuft || !titel.trim() || !von}>
            Speichern
          </button>
        </div>
      </form>
    </dialog>
  );
}
