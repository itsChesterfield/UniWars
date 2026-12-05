"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type CSSProperties } from "react";
import { toggleDeadlineErledigt } from "@/app/deadline/actions";
import { GoldLinie } from "@/components/bewegung/gold-fuellung";
import type { BuehneDaten } from "@/components/hub/hub-buehne";
import { meldung } from "@/components/meldung";
import { SCHNELL_ERFASSEN } from "@/components/quick-add";
import { fehlerMelden } from "@/lib/analytics";
import { alsNaechstes, dateiTyp, kuerzen, wannKurz, woche, zuletztText } from "@/lib/hub-buehne";
import { datumZeile, dazuOffen, hubSatz, jetztDran, jetztMeta, minutenWort } from "@/lib/hub-tisch";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import { berlinTageZwischen } from "@/lib/zeit";

export type TischDaten = BuehneDaten;

/** Fach als 8-px-Quadrat (DESIGN.md Abschnitt 9) */
function Fach({ farbe }: { farbe: string | null | undefined }) {
  return <span className="fach-quadrat" style={{ "--c": farbe ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />;
}

/**
 * Zentraler Hub als Schreibtisch (Aufgabe 16c, Leinwand „Neudesign“): Satz aus den Daten, „Jetzt dran“ mit
 * „Dazu offen“ (Prüfungen und „Dein Tag“ folgen im nächsten Schritt). Ein Fach ist der rote Faden. Ersetzt die Bühne
 * mit Kapiteln (Befund B1, B2: keine Riesenzahl, keine 01/02).
 */
export function HubTisch({ d }: { d: TischDaten }) {
  const [jetzt, setJetzt] = useState(() => new Date(d.serverJetzt));
  useEffect(() => {
    // Ruhig: Die Jetzt-Linie springt im Minutentakt, ohne Animation (DESIGN.md Abschnitt 7)
    const t = window.setInterval(() => setJetzt(new Date()), 60_000);
    const sofort = window.setTimeout(() => setJetzt(new Date()), 0);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(sofort);
    };
  }, []);
  const router = useRouter();
  const { oeffne } = useAufgabenDetail();
  const [laeuft, starte] = useTransition();
  const fach = (id: string | null) => d.faecher.find((f) => f.id === id);
  const fachName = (id: string | null) => fach(id)?.name ?? null;

  const kartenJeFach = useMemo(() => d.karten.stapel.map((s) => ({ fachId: s.fachId, anzahl: s.anzahl })), [d.karten]);
  const tage = woche({ stundenplan: d.stundenplan, deadlines: d.deadlines, pruefungen: d.pruefungen, todos: d.todos, fachName }, jetzt);
  const heute = tage.find((t) => t.heute);

  const j = jetztDran({ deadlines: d.deadlines, pruefungen: d.pruefungen, karten: kartenJeFach }, jetzt);
  const jFach = j ? fach(j.fachId) : undefined;

  // Voller Tag: weitere Fristen heute stehen statt „Dazu offen“ unter Jetzt dran
  // Teile von „Jetzt dran“ stehen schon in dessen Fortschritt, darum hier nicht noch einmal
  const teileVonJetzt = new Set(j ? d.deadlines.filter((x) => x.parent_deadline_id === j.id).map((x) => x.id) : []);
  const danach = alsNaechstes(d, jetzt).filter(
    (e) => e.id !== j?.id && !teileVonJetzt.has(e.id) && e.quelle !== "pruefung" && e.wann && berlinTageZwischen(jetzt, new Date(e.wann)) <= 0,
  );
  const offen = dazuOffen(d.dateien, j?.fachId ?? null);

  const abhaken = (id: string) =>
    starte(async () => {
      try {
        await toggleDeadlineErledigt(id, true);
        router.refresh();
      } catch (e) {
        fehlerMelden(e, { ort: "hub_abhaken" });
        meldung("Die Frist ließ sich nicht abhaken.", "fehler", () => abhaken(id));
      }
    });

  return (
    <div className="tisch">
      <div className="tisch-raster">
      <div className="tisch-haupt">
        <header className="tisch-kopf">
          <h1 className="tisch-satz">{hubSatz({ deadlines: d.deadlines, pruefungen: d.pruefungen, heute: heute?.ereignisse ?? [] }, jetzt)}</h1>
          <p className="tisch-datum">{datumZeile(jetzt)}</p>
        </header>

        <section className="tisch-jetzt" aria-labelledby="tisch-jetzt-titel">
          {j ? (
            <>
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                {j.art === "karten" ? `Lernrunde ${jFach?.name ?? j.titel}` : j.titel}
              </h2>
              <p className="tisch-meta">
                <Fach farbe={jFach?.farbe} />
                {j.art === "karten" ? `Vorschlag für ${j.titel}` : `Jetzt dran${jFach ? ` in ${jFach.name}` : ""}`}
              </p>
              <div className="tisch-fortschritt">
                <GoldLinie wert={j.art === "frist" && j.teile.gesamt ? j.teile.erledigt / j.teile.gesamt : 0} />
                <span className="tisch-meta">{jetztMeta(j, jetzt)}</span>
              </div>
              <div className="tisch-knoepfe">
                {j.art === "karten" ? (
                  <>
                    <Link className="knopf haupt" href={j.fachId ? `/karteikarten/lernen?fachId=${j.fachId}` : "/karteikarten/lernen"}>
                      Runde starten, etwa {minutenWort(j.minuten)}
                    </Link>
                    <button type="button" className="knopf leise" onClick={() => oeffne("pruefung", j.id)}>
                      Prüfung ansehen
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="knopf haupt" onClick={() => oeffne("deadline", j.id)}>
                      Öffnen
                    </button>
                    <button type="button" className="knopf leise" disabled={laeuft} onClick={() => abhaken(j.id)}>
                      Erledigt
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                Nichts dran.
              </h2>
              <p className="tisch-meta">Keine Frist und keine fälligen Karten vor einer Prüfung.</p>
              <div className="tisch-knoepfe">
                <button type="button" className="knopf haupt" onClick={() => window.dispatchEvent(new CustomEvent(SCHNELL_ERFASSEN, { detail: { quelle: "hub" } }))}>
                  Aufgabe erfassen
                </button>
              </div>
            </>
          )}

          {danach.length ? (
            <>
              <h3 className="tisch-klein">Danach heute, nach Frist sortiert</h3>
              <ol className="tisch-danach">
                {danach.slice(0, 5).map((e) => (
                  <li key={e.id}>
                    <button type="button" onClick={() => oeffne(e.quelle, e.id)}>
                      <span className="tisch-danach-titel">{e.titel}</span>
                      <span className="tisch-meta">
                        <Fach farbe={fach(e.fachId)?.farbe} />
                        {fachName(e.fachId) ?? e.art}, {wannKurz(e.wann, jetzt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          ) : offen.dateien.length ? (
            <>
              <h3 className="tisch-klein">{offen.titel}</h3>
              <div className="tisch-offen">
                {offen.dateien.map((f) => {
                  const typ = dateiTyp(f.mime_typ, f.name);
                  return (
                    <Link key={f.id} className="tisch-datei" href={typ === "PDF" ? `/pdf-reader/${f.id}` : "/dateiablage"}>
                      <span className={`tisch-vorschau ${typ === "PDF" ? "pdf" : typ === "Audio" ? "audio" : "text"}`} aria-hidden="true">
                        {typ === "Audio" ? Array.from({ length: 7 }, (_, i) => <i key={i} style={{ "--h": [18, 34, 24, 46, 28, 14, 38][i] } as CSSProperties} />) : <i />}
                      </span>
                      <span className="tisch-datei-name">{kuerzen(f.name.replace(/\.[^.]+$/, ""), 48)}</span>
                      <span className="tisch-meta">{zuletztText(f.geaendert_am, jetzt)}</span>
                    </Link>
                  );
                })}
              </div>
            </>
          ) : null}
        </section>

      </div>

      </div>
    </div>
  );
}
