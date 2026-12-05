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
import { TAGESPLAN, datumZeile, dazuOffen, hubSatz, jetztDran, jetztMeta, jetztStunde, kartenMinuten, minutenWort, pruefungsLeiste, sitztJeFach, tagesplan, uhrText, wochenRueckblick } from "@/lib/hub-tisch";
import { klausurCluster, vorschlagZeigen } from "@/lib/klausurphase";
import { darstellungWaehlen, usePersoenlich } from "@/lib/personalisierung-store";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import { berlinTageZwischen } from "@/lib/zeit";

export type TischDaten = BuehneDaten & {
  /** Lernstand aller Karten je Fach, für „x % der Karten sitzen“ */
  kartenStand: { fachId: string | null; intervall_tage: number }[];
};

/** Fach als 8-px-Quadrat (DESIGN.md Abschnitt 9) */
function Fach({ farbe }: { farbe: string | null | undefined }) {
  return <span className="fach-quadrat" style={{ "--c": farbe ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />;
}

/**
 * Zentraler Hub als Schreibtisch (Aufgabe 16c, Leinwand „Neudesign“): Satz aus den Daten, „Jetzt dran“ mit
 * „Dazu offen“, Prüfungen bis zur letzten, rechts „Dein Tag“. Ein Fach ist der rote Faden. Ersetzt die Bühne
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
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const tag = tage.find((t) => t.datum === gewaehlt) ?? heute ?? tage[0];

  const j = jetztDran({ deadlines: d.deadlines, pruefungen: d.pruefungen, karten: kartenJeFach }, jetzt);
  const jFach = j ? fach(j.fachId) : undefined;
  const pruef = pruefungsLeiste({ pruefungen: d.pruefungen, sitzt: sitztJeFach(d.kartenStand), karten: kartenJeFach, fachName }, jetzt);

  // Voller Tag: weitere Fristen heute stehen statt „Dazu offen“ unter Jetzt dran
  // Teile von „Jetzt dran“ stehen schon in dessen Fortschritt, darum hier nicht noch einmal
  const teileVonJetzt = new Set(j ? d.deadlines.filter((x) => x.parent_deadline_id === j.id).map((x) => x.id) : []);
  const danach = alsNaechstes(d, jetzt).filter(
    (e) => e.id !== j?.id && !teileVonJetzt.has(e.id) && e.quelle !== "pruefung" && e.wann && berlinTageZwischen(jetzt, new Date(e.wann)) <= 0,
  );
  const offen = dazuOffen(d.dateien, j?.fachId ?? null);

  // Lücke im Tagesplan: Lernrunde zum Fach von Jetzt dran, wenn dort Karten fällig sind
  const lernFach = j?.fachId ? kartenJeFach.filter((k) => k.fachId === j.fachId).reduce((n, k) => n + k.anzahl, 0) : 0;
  // Vergangene Tage der Woche: alles vorbei, keine Lücke mehr (sonst schlüge der Hub für gestern eine Lernrunde vor)
  const vergangen = Boolean(heute && tag.datum < heute.datum);
  const plan = tagesplan(tag.ereignisse, tag.heute ? jetzt : null, lernFach && jFach ? { fach: jFach.name, minuten: kartenMinuten(lernFach) } : null, vergangen);
  const linie = tag.heute ? jetztStunde(jetzt) : null;

  // Klausurphase (Personalisierung): Vorschlag bleibt, jetzt bei den Prüfungen
  const darstellung = usePersoenlich("darstellung", d.darstellung);
  const cluster = useMemo(() => klausurCluster(d.pruefungen, jetzt), [d.pruefungen, jetzt]);
  const klausurVorschlag = vorschlagZeigen(cluster, darstellung.klausurphase, jetzt);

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

        {pruef.spalten.length ? (
          <section className="tisch-pruefungen" aria-labelledby="tisch-pruef-titel">
            <h2 id="tisch-pruef-titel" className="tisch-abschnitt">
              Prüfungen <span className="tisch-leise">bis {pruef.bis}</span>
            </h2>
            <div className="tisch-zeitleiste" aria-hidden="true">
              <span className="tisch-zeitleiste-heute">heute</span>
              {pruef.spalten.map((s) => (
                <span key={s.id} className="fach-quadrat gross" style={{ "--c": fach(s.fachId)?.farbe ?? "var(--text-3)", "--lage": s.lage } as CSSProperties} />
              ))}
            </div>
            <div className="tisch-spalten">
              {pruef.spalten.map((s) => (
                <div key={s.id} className="tisch-spalte" style={{ "--c": fach(s.fachId)?.farbe ?? "var(--linie-2)" } as CSSProperties}>
                  <p className="tisch-spalte-titel">{s.titel}</p>
                  <p className="tisch-meta">{s.wann}</p>
                  <span className="tisch-felder" role="img" aria-label={`Bereitschaft ${s.felder} von 10`}>
                    {Array.from({ length: 10 }, (_, i) => (
                      <i key={i} className={i < s.felder ? "an" : undefined} />
                    ))}
                  </span>
                  <p className="tisch-meta">{s.sitzt}</p>
                  {s.faellig ? (
                    <Link className="tisch-link" href={s.fachId ? `/karteikarten/lernen?fachId=${s.fachId}` : "/karteikarten"}>
                      {s.faellig === 1 ? "1 Karte fällig" : `${s.faellig} Karten fällig`}
                    </Link>
                  ) : (
                    <span className="tisch-meta">nichts fällig</span>
                  )}
                </div>
              ))}
            </div>
            {klausurVorschlag && cluster ? (
              <p className="tisch-klausur">
                Ab jetzt kann der Hub in die Klausurphase wechseln.{" "}
                <button type="button" className="knopf leise klein" onClick={() => darstellungWaehlen({ ...darstellung, klausurphase: { bis: cluster.bis } })}>
                  Klausurphase starten
                </button>{" "}
                <button type="button" className="knopf leise klein" onClick={() => darstellungWaehlen({ ...darstellung, klausurphase: { abgelehnt: cluster.erste.id } })}>
                  Nicht jetzt
                </button>
              </p>
            ) : null}
          </section>
        ) : null}
      </div>

      <aside className="tisch-tag" aria-label="Dein Tag">
        <div className="tisch-woche" role="group" aria-label="Tag wählen">
          {tage.map((t) => (
            <button key={t.datum} type="button" aria-pressed={t.datum === tag.datum} aria-current={t.heute ? "date" : undefined} onClick={() => setGewaehlt(t.datum)}>
              {t.kurz}
              <span>{t.zahl}</span>
            </button>
          ))}
        </div>
        <div className="tisch-plan" style={{ "--stunden": TAGESPLAN.bis - TAGESPLAN.von } as CSSProperties}>
          {[8, 11, 14, 17].map((h) => (
            <span key={h} className="tisch-uhr" style={{ "--h": h - TAGESPLAN.von } as CSSProperties}>
              {h}:00
            </span>
          ))}
          {plan.map((b) => {
            const stil = { "--von": b.von - TAGESPLAN.von, "--dauer": b.bis - b.von, "--spur": b.spur, "--spuren": b.spuren, "--c": fach(b.fachId)?.farbe ?? "var(--text-3)" } as CSSProperties;
            const inhalt = (
              <>
                <span className="tisch-block-titel">{b.titel}</span>
                {b.unter ? <span className="tisch-meta">{b.unter}</span> : null}
              </>
            );
            return b.art === "luecke" ? (
              <Link key={b.id} className="tisch-block luecke" style={stil} href={lernFach && j?.fachId ? `/karteikarten/lernen?fachId=${j.fachId}` : "/aufgaben"}>
                {inhalt}
              </Link>
            ) : (
              <div key={b.id} className={`tisch-block ${b.art}${b.vorbei ? " vorbei" : ""}`} style={stil}>
                {inhalt}
              </div>
            );
          })}
          {linie !== null ? (
            <span className="tisch-jetztlinie" style={{ "--von": linie - TAGESPLAN.von } as CSSProperties}>
              <span>{uhrText(Math.floor(linie * 60) / 60).replace(/^(\d+)$/, "$1:00")}</span>
            </span>
          ) : null}
        </div>
        {d.mensa && tag.heute && d.mensa.gerichte?.length ? (
          <p className="tisch-meta tisch-mensa">
            Mensa heute: {d.mensa.gerichte.slice(0, 2).map((g) => g.name).join(", ")}
          </p>
        ) : null}
        <p className="tisch-rueckblick">{wochenRueckblick(d.lernSessions, jetzt)}</p>
      </aside>
      </div>
    </div>
  );
}
