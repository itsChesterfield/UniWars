"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import type { FaelligeKarten } from "@/components/hub/hub-daten";
import type { TischDaten } from "@/components/hub/hub-tisch";
import { bestandenImSemester } from "@/lib/einplanen";
import { fachFarbe } from "@/lib/fach-farben";
import { fachKuerzel, mitDosis, pruefungsLeiste, sitztJeFach } from "@/lib/hub-tisch";
import type { Tables } from "@/lib/supabase/types";

/**
 * Lernstand je Prüfung (Didi 11.12.: aus dem Hub in den Fortschritt, neben „Die Woche auf einem Blatt“).
 * Je Prüfung Name, Klausurdatum, Anteil der Karten, die sitzen, und die Tagesdosis; darunter die bestandenen Fächer.
 * Die Ergebnis-Abfrage nach der Klausur und der Vorschlag zur Klausurphase bleiben im Hub.
 */
export function LernstandPruefungen({
  pruefungen,
  faecher,
  karten,
  kartenStand,
  serverJetzt,
}: {
  pruefungen: Tables<"pruefung">[];
  faecher: Tables<"fach">[];
  karten: FaelligeKarten;
  kartenStand: TischDaten["kartenStand"];
  serverJetzt: string;
}) {
  const jetzt = new Date(serverJetzt);
  const fach = (id: string | null) => faecher.find((f) => f.id === id);
  const sitzt = sitztJeFach(kartenStand);
  const kartenJeFach = karten.stapel.map((s) => ({ fachId: s.fachId, anzahl: s.anzahl }));
  const liste = mitDosis(pruefungsLeiste({ pruefungen, sitzt, karten: kartenJeFach, fachName: (id) => fach(id)?.name ?? null }, jetzt).spalten, sitzt);
  const bestanden = bestandenImSemester(pruefungen, jetzt);

  return (
    <section className="lernstand-pruefungen" aria-labelledby="lernstand-titel">
      <div className="abschnitt-kopf">
        <h2 id="lernstand-titel" className="abschnitt-titel">
          Lernstand je Prüfung
        </h2>
      </div>
      {liste.length ? (
        <ul className="lp-liste">
          {liste.map((s) => {
            const f = fach(s.fachId);
            const c = { "--c": fachFarbe(f?.farbe) ?? "var(--text-2)" } as CSSProperties;
            return s.dosis ? (
              <li key={s.id} className="lp-zeile">
                <p className="lp-name">
                  <span className="fach-kuerzel" style={c} title={s.titel}>
                    {fachKuerzel(s.titel)}
                  </span>
                  <span className="lp-titel">{s.titel}</span>
                  <span className="lp-wann">Klausur {s.wann}</span>
                </p>
                <span className="lp-balken" style={{ ...c, "--anteil": s.anteil } as CSSProperties} role="img" aria-label={`${Math.round(s.anteil * 100)} Prozent sitzen`}>
                  <i />
                </span>
                <div className="lp-fuss">
                  <p className="lp-dosis">{s.dosis}</p>
                  {s.faellig ? (
                    <Link className="knopf neben klein" href={s.fachId ? `/karteikarten/lernen?fachId=${s.fachId}` : "/karteikarten/lernen"}>
                      Lernrunde starten
                    </Link>
                  ) : null}
                </div>
              </li>
            ) : (
              <li key={s.id} className="lp-leer">
                {s.titel}, Klausur {s.wann}: noch keine Karten.{" "}
                <Link className="lp-link" href="/karteikarten">
                  Karten anlegen
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="lp-leer">Keine Prüfung eingetragen. Trag deine Klausuren unter Aufgaben ein, dann siehst du hier, wie viel schon sitzt.</p>
      )}
      {bestanden.length ? (
        <p className="lp-leer">
          Bestanden in diesem Semester:{" "}
          {bestanden.map((p, i) => (
            <span key={p.id}>
              <span className="fach-quadrat" style={{ "--c": fachFarbe(fach(p.fach_id)?.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" /> {fach(p.fach_id)?.name ?? p.titel}
              {i < bestanden.length - 1 ? ", " : "."}
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}
