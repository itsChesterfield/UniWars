"use client";

/**
 * Eingabe für alles (Aufgabe 17, Schritt 5b): was `eingabeLesen` in der Palette erkennt, als Chips mit Hinweisen und
 * Vorschau im Tag; Anlegen ohne KI und danach ein Satz mit Rückgängig am Ort (7 s), der aus der Palette an seinen Platz
 * gleitet (240 ms, nur transform und opacity; bei reduzierter Bewegung nur Überblendung).
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { anlegenText, artName, fehlt, uhr, type Erkannt } from "@/lib/eingabe";
import { fachFarbe } from "@/lib/fach-farben";
import { fachKuerzel } from "@/lib/hub-tisch";
import { bewegungReduziert } from "@/lib/personalisierung-store";
import { fehlerMelden } from "@/lib/analytics";
import { createPruefung, deletePruefung } from "@/app/pruefung/actions";
import { createDeadline, deleteDeadline } from "@/app/deadline/actions";
import { createTodo, deleteTodo, todoEinplanen } from "@/app/todo/actions";
import { planBlockAnlegen, planBlockLoeschen } from "@/app/plan/actions";
import type { PlanAufgabe, PlanEingabe } from "@/lib/plan-eingabe";

/** FEA-139: erkannter Plan-Block mit vorgeschlagener Aufgabe (null: ohne Verknüpfung) */
export type PlanWahl = { eingabe: PlanEingabe; aufgabe: PlanAufgabe | null };

export type PaletteFach = { id: string; name: string; farbe: string | null };

export type Angelegt = { text: string; farbe: string | null; fach: string | null; rueckgaengig: () => Promise<void> };

/** Satz und Fach für die Meldung, sofort und ohne Server */
export function angelegtSatz(e: Erkannt, faecher: PaletteFach[], plan: PlanWahl | null = null) {
  const fach = e.fach ? faecher.find((f) => f.id === e.fach!.id) ?? null : null;
  const wann = [e.datumText, e.von !== null ? uhr(e.von) : null].filter(Boolean).join(" ");
  return { text: `${e.titel} ${plan ? "eingeplant" : "angelegt"}${wann ? `, ${wann}` : ""}.`, farbe: fach?.farbe ?? null, fach: fach?.name ?? null };
}

/** Legt an, was erkannt wurde, und gibt das Rückgängig zurück. Termine sind Einträge vom Typ TERMIN (ohne Feld für den Ort). */
export async function erkanntAnlegen(e: Erkannt, plan: PlanWahl | null = null): Promise<() => Promise<void>> {
  const fach = e.fach?.id ?? null;
  if (plan) {
    const r = await planBlockAnlegen({ ...plan.eingabe, aufgabeTyp: plan.aufgabe?.typ ?? null, aufgabeId: plan.aufgabe?.id ?? null });
    if (!r.ok) throw new Error(r.fehler);
    return async () => {
      const weg = await planBlockLoeschen(r.daten.id);
      if (!weg.ok) throw new Error(weg.fehler);
    };
  }
  const dauer = e.dauer?.minuten ?? null;
  if (e.art === "PRUEFUNG") {
    const p = await createPruefung({ titel: e.titel, fach_id: fach!, datum: e.start!, raum: e.raum, status: "ANSTEHEND", dauer_minuten: dauer });
    return () => deletePruefung(p.id);
  }
  if (e.art === "AUFGABE") {
    const t = await createTodo({ titel: e.titel, fach_id: fach, prioritaet: "MITTEL" });
    if (e.start) await todoEinplanen(t.id, e.start);
    return () => deleteTodo(t.id);
  }
  const [d] = await createDeadline({
    titel: e.art === "TERMIN" && e.raum ? `${e.titel}, ${e.raum}` : e.titel,
    fach_id: fach,
    faellig_am: e.start!,
    typ: e.art,
    kategorie: "NORMAL",
    dauerMinuten: e.art === "TERMIN" ? dauer : null,
  });
  return () => deleteDeadline(d.id);
}

function Kuerzel({ name, farbe }: { name: string; farbe: string | null }) {
  return (
    <span className="fach-kuerzel" style={{ "--c": fachFarbe(farbe) ?? "var(--text-2)" } as CSSProperties}>
      {fachKuerzel(name)}
    </span>
  );
}

const TAG_VON = 8 * 60;
const TAG_BIS = 20 * 60;
const anteil = (min: number) => `${(Math.min(TAG_BIS, Math.max(TAG_VON, min)) - TAG_VON) / (TAG_BIS - TAG_VON) * 100}%`;

export function PaletteErkannt({
  e,
  faecher,
  aktiv,
  beschaeftigt,
  onAnlegen,
  knopf,
  plan = null,
  ohneAufgabe,
}: {
  e: Erkannt;
  faecher: PaletteFach[];
  aktiv: boolean;
  beschaeftigt: boolean;
  onAnlegen: () => void;
  knopf: React.Ref<HTMLButtonElement>;
  plan?: PlanWahl | null;
  /** Vorschlag verwerfen: der Block wird ohne Aufgabe angelegt */
  ohneAufgabe?: () => void;
}) {
  const fach = e.fach ? faecher.find((f) => f.id === e.fach!.id) ?? null : null;
  const zeit = e.von !== null ? (e.bis !== null && e.bis > e.von ? `${uhr(e.von)} bis ${uhr(e.bis)}` : uhr(e.von)) : null;
  const chips: [string, React.ReactNode][] = [["Art", plan ? "Plan-Block" : artName(e)]];
  if (fach) chips.push(["Fach", <><Kuerzel name={fach.name} farbe={fach.farbe} />{fach.name}</>]);
  if (e.datumText) chips.push(["Datum", e.datumText]);
  if (zeit) chips.push(["Zeit", zeit]);
  if (e.raum) chips.push(["Ort", e.raum]);
  if (plan?.aufgabe) chips.push(["Aufgabe", plan.aufgabe.titel]);
  // Ein Plan-Block braucht kein Fach und keine Abgabe-Angaben (FEA-139)
  const luecke = plan ? null : fehlt(e);
  const hinweise = [...e.hinweise, ...(luecke ? [luecke] : [])];
  const ende = e.bis !== null && e.bis > (e.von ?? 0) ? e.bis : (e.von ?? 0) + 15;

  return (
    <div className="pe-erkannt" id="bp-erkannt">
      <p className="pe-klein">Erkannt</p>
      <ul className="pe-chips" aria-label="Erkannt">
        {chips.map(([art, wert]) => (
          <li key={`${art}-${typeof wert === "string" ? wert : fach?.id}`} className="pe-chip">
            <span className="pe-chip-art">{art}</span>
            <span className="pe-chip-wert">{wert}</span>
          </li>
        ))}
      </ul>
      {hinweise.length > 0 && <p className="pe-klein pe-hinweis">{hinweise.join(" ")}</p>}
      {plan?.aufgabe && ohneAufgabe ? (
        <p className="pe-klein pe-hinweis">
          Verknüpft mit der offenen Aufgabe „{plan.aufgabe.titel}“.{" "}
          <button type="button" className="pe-link" onClick={ohneAufgabe}>
            Ohne Aufgabe
          </button>
        </p>
      ) : null}
      {e.von !== null && (
        <div className="pe-tag" aria-hidden>
          <div className="pe-klein pe-tag-kopf">
            <span>{[e.datumText ?? "Heute", e.raum].filter(Boolean).join(", ")}</span>
            <span>8 bis 20 Uhr</span>
          </div>
          <div className="pe-tag-leiste">
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i} className="pe-tag-stunde" style={{ left: `${((i + 1) / 12) * 100}%` }} />
            ))}
            <span
              className="pe-tag-block"
              style={{
                left: anteil(e.von),
                width: `max(4px, calc(${anteil(ende)} - ${anteil(e.von)}))`,
                background: fachFarbe(fach?.farbe) ?? "var(--text-2)",
              }}
            />
          </div>
        </div>
      )}
      <div className="pe-anlegen">
        <button
          ref={knopf}
          type="button"
          id="bp-anlegen"
          role="option"
          aria-selected={aktiv}
          className={`knopf haupt klein${aktiv ? " aktiv" : ""}`}
          disabled={beschaeftigt || luecke !== null}
          aria-busy={beschaeftigt}
          onClick={onAnlegen}
        >
          {plan ? `${e.titel} einplanen` : anlegenText(e)}
        </button>
        {!luecke && <span className="pe-klein">oder Enter</span>}
      </div>
    </div>
  );
}

const SICHTBAR_MS = 7000;

/** Satz nach dem Anlegen, unten am Rand; gleitet aus der Stelle des Knopfs in der Palette an seinen Platz */
export function PaletteAngelegt({ angelegt, von, onZu }: { angelegt: Angelegt; von: DOMRect | null; onZu: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const zurueck = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    zurueck.current?.focus({ preventScroll: true });
    if (bewegungReduziert() || !von) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
      return;
    }
    const ziel = el.getBoundingClientRect();
    const dx = von.left - ziel.left;
    const dy = von.top - ziel.top;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px) scale(0.96)`, opacity: 0.4 }, { transform: "none", opacity: 1 }],
      { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
  }, [von]);

  useEffect(() => {
    const id = window.setTimeout(onZu, SICHTBAR_MS);
    return () => window.clearTimeout(id);
  }, [onZu]);

  return createPortal(
    <div ref={ref} className="pe-angelegt" role="status" aria-live="polite">
      {angelegt.fach && <Kuerzel name={angelegt.fach} farbe={angelegt.farbe} />}
      <p>{angelegt.text}</p>
      <button
        ref={zurueck}
        type="button"
        className="knopf leise klein"
        onClick={async () => {
          onZu();
          try {
            await angelegt.rueckgaengig();
          } catch (err) {
            fehlerMelden(err, { ort: "eingabe_rueckgaengig" });
          }
        }}
      >
        Rückgängig
      </button>
    </div>,
    document.body,
  );
}
