"use client";

import { useState, type CSSProperties } from "react";
import { track } from "@/lib/analytics";
import { fachFarbe } from "@/lib/fach-farben";
import { notenText } from "@/lib/noten";
import { ZIELE, hoechstens, mitAnnahmen, skalaLage, startAnnahme, type NoteMitId } from "@/lib/noten-annahmen";
import type { FachOption } from "@/lib/fach-option";

type Offen = { id: string; titel: string; fachId: string; datum: string | null };

/**
 * Noten „Rechner an der Note“ (Aufgabe 14): Regler an den offenen Teilnoten, die Gesamtnote wandert live auf einer
 * Skala, ein Ziel lässt sich antippen, darunter der Satz „Dafür brauchst du … höchstens eine X“.
 * Nur Annahmen, nichts wird gespeichert. Erscheint nur, wenn es offene Teilnoten gibt.
 */
export function NotenAnnahmen({
  noten,
  offen,
  faecher,
  ectsVon,
  modulNote,
  gesamt,
}: {
  noten: NoteMitId[];
  offen: Offen[];
  faecher: FachOption[];
  ectsVon: (fachId: string) => number | null;
  modulNote: (fachId: string) => number | null;
  gesamt: number | null;
}) {
  const [annahmen, setAnnahmen] = useState<Record<string, number>>(() => Object.fromEntries(offen.map((o) => [o.id, startAnnahme(modulNote(o.fachId), gesamt)])));
  const startZiel = gesamt ?? 2;
  const [ziel, setZiel] = useState<number>(() => [...ZIELE].reduce((a, b) => (Math.abs(b - startZiel) < Math.abs(a - startZiel) ? b : a), ZIELE[0]));
  const [blick, setBlick] = useState(offen[0]?.id ?? "");
  const [gemeldet, setGemeldet] = useState(false);
  if (offen.length === 0) return null;

  const voraus = mitAnnahmen(noten, annahmen, ectsVon);
  const imBlick = offen.find((o) => o.id === blick) ?? offen[0];
  const bedarf = hoechstens(noten, annahmen, imBlick.id, ziel, ectsVon);
  const fachName = (id: string) => faecher.find((f) => f.id === id)?.name ?? "Archiviertes Fach";
  const farbeVon = (id: string) => fachFarbe(faecher.find((f) => f.id === id)?.farbe) ?? "var(--text-3)";
  const satz =
    bedarf.art === "sicher"
      ? `Das Ziel hältst du sogar mit einer 4,0 in ${imBlick.titel}.`
      : bedarf.art === "unmoeglich"
        ? `Mit diesen Annahmen reicht auch eine 1,0 in ${imBlick.titel} nicht.`
        : null;

  const setzen = (id: string, wert: number) => {
    if (!gemeldet) {
      setGemeldet(true);
      track("rechner_benutzt", { rechner: "annahmen" });
    }
    setBlick(id);
    setAnnahmen((a) => ({ ...a, [id]: wert }));
  };

  return (
    <section className="na" aria-labelledby="na-titel">
      <div className="na-kopf">
        <div>
          <h2 id="na-titel" className="abschnitt-titel">
            Wenn es so kommt
          </h2>
          <p className="abschnitt-info">Voraussichtliche Gesamtnote mit deinen Annahmen für offene Noten. Nichts davon wird gespeichert.</p>
        </div>
        <p className="na-wert" aria-live="polite">
          <span className="sr-only">Voraussichtlich </span>
          <span className="zahl">{voraus === null ? "noch offen" : notenText(voraus)}</span>
        </p>
      </div>

      <div className="na-skala" aria-hidden="true">
        <div className="na-skala-spur" />
        <div className="na-skala-lauf ziel" style={{ "--lage": skalaLage(ziel) } as CSSProperties}>
          <i />
        </div>
        {voraus !== null && (
          <div className="na-skala-lauf note" style={{ "--lage": skalaLage(voraus) } as CSSProperties}>
            <i />
          </div>
        )}
        <div className="na-skala-zahlen">
          {["1,0", "2,0", "3,0", "4,0"].map((z) => (
            <span key={z} className="zahl">
              {z}
            </span>
          ))}
        </div>
      </div>

      <div className="na-ziel">
        <span id="na-ziel-titel">Mein Ziel</span>
        <div className="segment" role="group" aria-labelledby="na-ziel-titel">
          {ZIELE.map((z) => (
            <button key={z} type="button" aria-pressed={z === ziel} onClick={() => setZiel(z)}>
              <span className="zahl">{notenText(z)}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="na-satz" aria-live="polite">
        {satz ?? (
          <>
            Dafür brauchst du in {imBlick.titel} höchstens eine <b className="zahl">{bedarf.art === "note" ? notenText(bedarf.wert) : ""}</b>.
          </>
        )}
      </p>

      <ul className="na-liste">
        {offen.map((o) => {
          const wert = annahmen[o.id] ?? 2;
          const feld = `na-regler-${o.id}`;
          return (
            <li key={o.id} className={o.id === imBlick.id ? "im-blick" : undefined} style={{ "--c": farbeVon(o.fachId) } as CSSProperties}>
              <label htmlFor={feld} className="na-name">
                <span>{o.titel}</span>
                <small>
                  {fachName(o.fachId)}
                  {o.datum ? `, ${new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "short" }).format(new Date(`${o.datum}T12:00:00`))}` : ""}
                </small>
              </label>
              <input
                id={feld}
                type="range"
                min={10}
                max={40}
                step={1}
                value={Math.round(wert * 10)}
                aria-valuetext={notenText(wert)}
                onChange={(e) => setzen(o.id, Number(e.target.value) / 10)}
                onFocus={() => setBlick(o.id)}
                style={{ "--anteil": skalaLage(wert) } as CSSProperties}
              />
              <span className="na-annahme zahl">{notenText(wert)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
