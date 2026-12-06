"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toggleDeadlineErledigt } from "@/app/deadline/actions";
import type { BuehneDaten } from "@/components/hub/hub-buehne";
import { AbhakListe } from "@/components/hub/freude";
import { meldung } from "@/components/meldung";
import { SCHNELL_ERFASSEN } from "@/components/quick-add";
import { fehlerMelden } from "@/lib/analytics";
import { browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { ABEND_SCHLUESSEL, ABGABE_HALT, ERLEDIGT, abendFrei, abendZeigen, abgabeSatz } from "@/lib/freude";
import { alsNaechstes, dateiTyp, kuerzen, wannKurz, woche, zuletztText } from "@/lib/hub-buehne";
import { fachFarbe } from "@/lib/fach-farben";
import {
  fachKuerzel, hubSatz, jetztDran, jetztStunde, kartenMinuten, mensaZeile, minutenWort, mitDosis, naechsterTermin, planFenster, pruefungsLeiste, restZeit, sitztJeFach, tagesplan, uhrText, vierzehnTage, wochenRueckblick,
} from "@/lib/hub-tisch";
import { klausurCluster, vorschlagZeigen } from "@/lib/klausurphase";
import { darstellungWaehlen, usePersoenlich } from "@/lib/personalisierung-store";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import { berlinDatum, berlinTageZwischen } from "@/lib/zeit";

export type TischDaten = BuehneDaten & {
  /** Lernstand aller Karten je Fach, für „x % der Karten sitzen“ */
  kartenStand: { fachId: string | null; intervall_tage: number }[];
};

/** Kürzel-Chip nur am Anfang einer Zeile (DESIGN.md Abschnitt 3) */
function Kuerzel({ name, farbe, platz = false }: { name: string | null | undefined; farbe: string | null | undefined; platz?: boolean }) {
  if (!name) return platz ? <span className="fach-kuerzel-platz" /> : null;
  return (
    <span className="fach-kuerzel" style={{ "--c": fachFarbe(farbe) ?? "var(--text-2)" } as CSSProperties} title={name}>
      {fachKuerzel(name)}
    </span>
  );
}

/** Restzeit in Gold; in der letzten Stunde tickt sie (einziger tickender Wert im Hub, Mono) */
function Rest({ faellig, serverJetzt, haelt = false }: { faellig: string; serverJetzt: Date; haelt?: boolean }) {
  const [jetzt, setJetzt] = useState(serverJetzt);
  const r = restZeit(faellig, jetzt);
  const tickt = Boolean(r?.tickt);
  useEffect(() => {
    // „Abgabe raus“: die Restzeit hält an, bevor sie zum Satz wird
    if (haelt) return;
    const t = window.setInterval(() => setJetzt(new Date()), tickt ? 1000 : 30_000);
    return () => window.clearInterval(t);
  }, [tickt, haelt]);
  if (!r) return null;
  return (
    <p className={`tisch-rest${haelt ? " haelt" : ""}`}>
      noch <span className={r.tickt ? "tickt" : undefined}>{r.text}</span>
    </p>
  );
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
  const fach = (id: string | null) => d.faecher.find((f) => f.id === id);
  const fachName = (id: string | null) => fach(id)?.name ?? null;

  const kartenJeFach = useMemo(() => d.karten.stapel.map((s) => ({ fachId: s.fachId, anzahl: s.anzahl })), [d.karten]);
  const tage = woche({ stundenplan: d.stundenplan, deadlines: d.deadlines, pruefungen: d.pruefungen, todos: d.todos, fachName }, jetzt);
  const heute = tage.find((t) => t.heute);
  const tag = heute ?? tage[0];

  const jLive = jetztDran({ deadlines: d.deadlines, pruefungen: d.pruefungen, karten: kartenJeFach }, jetzt);
  // Abgabe raus: Jetzt dran bleibt mit dem Satz stehen, bis Rückgängig abgelaufen ist
  const [abgabe, setAbgabe] = useState<{ j: NonNullable<typeof jLive>; satz: string | null } | null>(null);
  const abgabeUhren = useRef<number[]>([]);
  useEffect(() => () => abgabeUhren.current.forEach((t) => window.clearTimeout(t)), []);
  const j = abgabe?.j ?? jLive;
  const jFach = j ? fach(j.fachId) : undefined;
  const sitzt = sitztJeFach(d.kartenStand);
  const lernstand = mitDosis(pruefungsLeiste({ pruefungen: d.pruefungen, sitzt, karten: kartenJeFach, fachName }, jetzt).spalten, sitzt);
  const vierzehn = vierzehnTage(d, jetzt);

  // Voller Tag: weitere Fristen heute stehen statt „Dazu offen“ unter Jetzt dran
  // Teile von „Jetzt dran“ stehen schon in dessen Fortschritt, darum hier nicht noch einmal
  const teileVonJetzt = new Set(j ? d.deadlines.filter((x) => x.parent_deadline_id === j.id).map((x) => x.id) : []);
  const danach = alsNaechstes(d, jetzt).filter(
    (e) => e.id !== j?.id && !teileVonJetzt.has(e.id) && e.quelle !== "pruefung" && e.wann && berlinTageZwischen(jetzt, new Date(e.wann)) <= 0,
  );

  // Lücke im Tagesplan: Lernrunde zum Fach von Jetzt dran, wenn dort Karten fällig sind
  const lernFach = j?.fachId ? kartenJeFach.filter((k) => k.fachId === j.fachId).reduce((n, k) => n + k.anzahl, 0) : 0;
  // Dein Tag: ab eine Stunde vor jetzt, nur volle Stunden (Entwurf 6.12.)
  const fenster = planFenster(tag.heute ? jetzt : null);
  const plan = tagesplan(tag.ereignisse, tag.heute ? jetzt : null, lernFach && jFach ? { fach: jFach.name, minuten: kartenMinuten(lernFach) } : null, false, fenster);
  const stunde = tag.heute ? jetztStunde(jetzt) : null;
  const linie = stunde !== null && stunde >= fenster.von && stunde <= fenster.bis ? stunde : null;
  const luecke = plan.find((b) => b.art === "luecke");
  const mensa = mensaZeile(plan, d.mensa ?? null, tag.heute ? jetzt : null);
  // Mensa gewählt, aber kein Speiseplan geladen: mittags ein leiser Fehler mit „Erneut versuchen“ (Zustand Fehler, Entwurf 6.12.)
  const mensaFehler = Boolean(d.mensaGewaehlt && !d.mensa && stunde !== null && stunde >= 11 && stunde < 14);
  // Wochenrückblick nur sonntags und montags (Entwurf 6.12.), sonst eigene Ansicht
  const rueckblickTag = ["So", "Mo"].includes(tag.kurz);
  const unterzeile = naechsterTermin(heute?.ereignisse ?? [], jetzt);

  // Klausurphase (Personalisierung): Vorschlag bleibt, jetzt bei den Prüfungen
  const darstellung = usePersoenlich("darstellung", d.darstellung);
  const cluster = useMemo(() => klausurCluster(d.pruefungen, jetzt), [d.pruefungen, jetzt]);
  const klausurVorschlag = vorschlagZeigen(cluster, darstellung.klausurphase, jetzt);

  const [speiseplan, setSpeiseplan] = useState(false);
  const naechsteFrist = d.deadlines
    .filter((x) => !x.erledigt && !x.parent_deadline_id && new Date(x.faellig_am).getTime() > jetzt.getTime())
    .sort((a, b) => a.faellig_am.localeCompare(b.faellig_am))[0];

  // Lokal zuerst (Freude-Moment „Aufgabe erledigt“): der Server wird erst gefragt, wenn die Zeile ausgeglitten ist
  const speichern = async (id: string, erledigt: boolean) => {
    try {
      await toggleDeadlineErledigt(id, erledigt);
      router.refresh();
      return true;
    } catch (e) {
      fehlerMelden(e, { ort: "hub_abhaken" });
      meldung(erledigt ? "Die Frist ließ sich nicht abhaken." : "Die Frist ließ sich nicht wieder öffnen.", "fehler", () => speichern(id, erledigt));
      return false;
    }
  };

  const abgeben = (jf: NonNullable<typeof jLive>) => {
    if (jf.art !== "frist") return;
    setAbgabe({ j: jf, satz: null });
    abgabeUhren.current = [
      window.setTimeout(async () => {
        setAbgabe({ j: jf, satz: abgabeSatz(jf.faellig, new Date(), jf.abgabe) });
        if (!(await speichern(jf.id, true))) {
          setAbgabe(null);
          return;
        }
        abgabeUhren.current.push(window.setTimeout(() => setAbgabe(null), ERLEDIGT.rueckgaengig));
      }, ABGABE_HALT),
    ];
  };
  const abgabeZurueck = async () => {
    if (!abgabe) return;
    abgabeUhren.current.forEach((t) => window.clearTimeout(t));
    if (abgabe.satz && !(await speichern(abgabe.j.id, false))) return;
    setAbgabe(null);
  };

  // Freier Abend: ab 16 Uhr nichts mehr offen; die Bewegung höchstens einmal am Tag
  const heuteIso = berlinDatum(jetzt);
  const frei = Boolean(tag.heute) && abendFrei({
    stunde,
    termineOffen: plan.filter((b) => b.art !== "luecke" && !b.vorbei).length,
    fristenOffen: danach.length + d.deadlines.filter((x) => !x.erledigt && berlinTageZwischen(jetzt, new Date(x.faellig_am)) === 0).length,
    kartenFaellig: kartenJeFach.reduce((n, k) => n + k.anzahl, 0),
  });
  const abendGesehen = useBrowserWert(ABEND_SCHLUESSEL, heuteIso);
  const abendKommt = abendZeigen(frei, abendGesehen, heuteIso);
  useEffect(() => {
    if (!abendKommt) return;
    const t = window.setTimeout(() => browserWertSchreiben(ABEND_SCHLUESSEL, heuteIso), 400);
    return () => window.clearTimeout(t);
  }, [abendKommt, heuteIso]);

  return (
    <div className="tisch">
      <div className="tisch-raster">
      <div className="tisch-haupt">
        <header className="tisch-kopf">
          <h1 className="tisch-satz">{hubSatz({ deadlines: d.deadlines, pruefungen: d.pruefungen, heute: heute?.ereignisse ?? [] }, jetzt)}</h1>
          {unterzeile ? <p className="tisch-unter">{unterzeile}</p> : null}
          {rueckblickTag ? <p className="tisch-unter leise">{wochenRueckblick(d.lernSessions, jetzt)}</p> : null}
        </header>

        <section className="tisch-jetzt" aria-labelledby="tisch-jetzt-titel">
          {j ? (
            <>
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                {j.art === "karten" ? `Lernrunde ${jFach?.name ?? j.titel}` : j.titel}
              </h2>
              <p className="tisch-jetzt-meta">
                <Kuerzel name={jFach?.name} farbe={jFach?.farbe} />
                {j.art === "karten"
                  ? `Vorschlag für ${j.titel}, ${j.karten === 1 ? "1 Karte" : `${j.karten} Karten`} fällig`
                  : `Jetzt dran${jFach ? `, ${jFach.name}` : ""}, ${j.abgabe ? "Abgabe" : "fällig"} ${wannKurz(j.faellig, jetzt)}`}
              </p>
              {j.art === "frist" ? (
                <div className="tisch-fortschritt">
                  {j.teile.gesamt ? (
                    <>
                      <span className="tisch-segmente" style={{ "--c": fachFarbe(jFach?.farbe) ?? "var(--text)" } as CSSProperties} aria-hidden="true">
                        {Array.from({ length: j.teile.gesamt }, (_, i) => (
                          <i key={i} className={i < j.teile.erledigt ? "an" : undefined} />
                        ))}
                      </span>
                      <p className="tisch-meta">
                        {j.teile.erledigt} von {j.teile.gesamt} Abschnitten
                      </p>
                    </>
                  ) : null}
                  {abgabe?.satz ? (
                    <p className="tisch-rest tisch-abgabe-satz" role="status">
                      {abgabe.satz}
                    </p>
                  ) : (
                    <Rest faellig={j.faellig} serverJetzt={jetzt} haelt={Boolean(abgabe)} />
                  )}
                </div>
              ) : null}
              <div className="tisch-knoepfe">
                {j.art === "karten" ? (
                  <>
                    <Link className="knopf haupt" href={j.fachId ? `/karteikarten/lernen?fachId=${j.fachId}` : "/karteikarten/lernen"}>
                      Runde starten, etwa {minutenWort(j.minuten)}
                    </Link>
                    <button type="button" className="knopf neben" onClick={() => oeffne("pruefung", j.id)}>
                      Prüfung ansehen
                    </button>
                  </>
                ) : abgabe?.satz ? (
                  <button type="button" className="knopf neben" onClick={abgabeZurueck}>
                    Rückgängig
                  </button>
                ) : (
                  <>
                    <button type="button" className="knopf haupt" onClick={() => oeffne("deadline", j.id)}>
                      Öffnen
                    </button>
                    <button type="button" className="knopf neben" disabled={Boolean(abgabe)} onClick={() => abgeben(j)}>
                      {j.abgabe ? "Als abgegeben markieren" : "Erledigt"}
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 id="tisch-jetzt-titel" className="tisch-jetzt-titel">
                Heute ist nichts fällig.
              </h2>
              <p className="tisch-jetzt-meta">
                {naechsteFrist ? `Die nächste Frist ist ${wannKurz(naechsteFrist.faellig_am, jetzt)}: ${naechsteFrist.titel}.` : "Keine Frist und keine fälligen Karten."}
              </p>
              <div className="tisch-knoepfe">
                <button type="button" className="knopf haupt" onClick={() => window.dispatchEvent(new CustomEvent(SCHNELL_ERFASSEN, { detail: { quelle: "hub" } }))}>
                  Aufgabe erfassen
                </button>
              </div>
            </>
          )}
        </section>

        {danach.length ? (
          <section className="tisch-danach" aria-labelledby="tisch-danach-titel">
            <div className="tisch-abschnitt-kopf">
              <h2 id="tisch-danach-titel" className="tisch-abschnitt">
                Danach heute
              </h2>
              {luecke ? <p className="tisch-meta">frei ist {uhrText(luecke.von)} bis {uhrText(luecke.bis)} Uhr</p> : null}
            </div>
            <AbhakListe
              max={3}
              speichern={speichern}
              zeilen={danach.map((e) => ({
                id: e.id,
                titel: e.titel,
                abhakbar: e.quelle === "deadline",
                vorne: <Kuerzel name={fachName(e.fachId)} farbe={fach(e.fachId)?.farbe} platz />,
                meta: wannKurz(e.wann, jetzt),
                oeffnen: () => oeffne(e.quelle, e.id),
              }))}
            />
            {danach.length > 3 ? (
              <Link className="tisch-link" href="/aufgaben">
                {danach.length - 3} weitere in Aufgaben
              </Link>
            ) : null}
          </section>
        ) : null}

      </div>

      <aside className="tisch-tag" aria-labelledby="tisch-tag-titel">
        <div className="tisch-abschnitt-kopf">
          <h2 id="tisch-tag-titel" className="tisch-abschnitt">
            Dein Tag
          </h2>
          <p className="tisch-meta">ab {fenster.von} Uhr</p>
        </div>
        <div className="tisch-plan" style={{ "--stunden": fenster.bis - fenster.von } as CSSProperties}>
          {Array.from({ length: fenster.bis - fenster.von + 1 }, (_, i) => fenster.von + i).map((h) => (
            <span key={h} className="tisch-uhr" style={{ "--h": h - fenster.von } as CSSProperties}>
              {h}:00
            </span>
          ))}
          {plan.map((b) => {
            const stil = { "--von": b.von - fenster.von, "--dauer": b.bis - b.von, "--spur": b.spur, "--spuren": b.spuren, "--c": fachFarbe(fach(b.fachId)?.farbe) ?? "var(--text-3)" } as CSSProperties;
            // Freier Abend: der Satz ersetzt die Lücken-Zeile
            if (b.art === "luecke" && frei) return null;
            return b.art === "luecke" ? (
              <p key={b.id} className="tisch-vorschlag" style={stil}>
                {b.titel}. {b.unter}.
                {lernFach && j?.fachId ? (
                  <Link className="tisch-link" href={`/karteikarten/lernen?fachId=${j.fachId}`}>
                    Übernehmen
                  </Link>
                ) : null}
              </p>
            ) : (
              <div key={b.id} className={`tisch-block ${b.art}${b.vorbei ? " vorbei" : ""}`} style={stil}>
                <span className="tisch-block-titel">{b.titel}</span>
                {b.unter ? <span className="tisch-meta">{b.unter}</span> : null}
              </div>
            );
          })}
          {mensa ? (
            <p className="tisch-vorschlag" style={{ "--von": mensa.von - fenster.von, "--dauer": 0.5 } as CSSProperties}>
              {mensa.text}
              <button type="button" className="tisch-link" aria-expanded={speiseplan} aria-controls="tisch-speiseplan" onClick={() => setSpeiseplan((x) => !x)}>
                Speiseplan
              </button>
            </p>
          ) : null}
          {mensaFehler && stunde !== null ? (
            <p className="tisch-vorschlag" role="status" style={{ "--von": Math.max(11, stunde) - fenster.von } as CSSProperties}>
              Speiseplan gerade nicht erreichbar.
              <button type="button" className="tisch-link" onClick={() => router.refresh()}>
                Erneut versuchen
              </button>
            </p>
          ) : null}
          {mensa && speiseplan && d.mensa ? (
            <div id="tisch-speiseplan" className="tisch-speiseplan ebene" role="dialog" aria-label={`Speiseplan ${d.mensa.mensa}`} style={{ "--von": mensa.von - fenster.von + 0.5 } as CSSProperties}>
              <ul>
                {d.mensa.gerichte.map((g) => (
                  <li key={g.name}>
                    <span>{g.name}</span>
                    <span className="tisch-meta">{g.preis === null ? "" : g.preis.toFixed(2).replace(".", ",")}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {frei && linie !== null ? (
            <>
              <span className={`tisch-frei${abendKommt ? " kommt" : ""}`} style={{ "--von": linie - fenster.von } as CSSProperties} aria-hidden="true" />
              <p className={`tisch-vorschlag tisch-frei-satz${abendKommt ? " kommt" : ""}`} style={{ "--von": linie - fenster.von + 0.25 } as CSSProperties}>
                Der Abend ist frei.
              </p>
            </>
          ) : null}
          {linie !== null ? (
            <span className="tisch-jetztlinie" style={{ "--von": linie - fenster.von } as CSSProperties}>
              <span>{uhrText(Math.floor(linie * 60) / 60).replace(/^(\d+)$/, "$1:00")}</span>
            </span>
          ) : null}
        </div>
      </aside>
      </div>

      <section className="tisch-tage" aria-labelledby="tisch-tage-titel">
        <div className="tisch-abschnitt-kopf links">
          <h2 id="tisch-tage-titel" className="tisch-abschnitt">
            Nächste 14 Tage
          </h2>
          <p className="tisch-meta">{vierzehn.satz}</p>
        </div>
        <div className="tisch-tage-rollen">
        <ol className="tisch-tage-achse" style={{ gridTemplateColumns: vierzehn.tage.map((t) => (t.wochenende ? "minmax(0, 0.5fr)" : "minmax(0, 1fr)")).join(" ") }}>
          {vierzehn.tage.map((t) => (
            <li key={t.datum} className={t.wochenende ? "we" : undefined}>
              <p className="tisch-tage-tag">{t.kurz}</p>
              {t.eintraege.map((e) => (
                <button key={e.id} type="button" className={`tisch-tage-ein${e.pruefung ? " pruefung" : ""}`} title={e.titel} onClick={() => oeffne(e.pruefung ? "pruefung" : "deadline", e.id)}>
                  <span className="tisch-tage-titel">
                    <span className="fach-quadrat" style={{ "--c": fachFarbe(fach(e.fachId)?.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />
                    <span>{e.titel}</span>
                  </span>
                  <span className="tisch-meta">{e.zeit}</span>
                </button>
              ))}
            </li>
          ))}
        </ol>
        </div>
      </section>

      <div className="tisch-unten">
        <section className="tisch-lernstand" aria-labelledby="tisch-lernstand-titel">
          <h2 id="tisch-lernstand-titel" className="tisch-abschnitt">
            Lernstand je Prüfung
          </h2>
          {lernstand.length ? (
            <ul>
              {lernstand.map((s) =>
                s.dosis ? (
                  <li key={s.id} className="tisch-lz">
                    <div>
                      <p className="tisch-lz-name">
                        <Kuerzel name={s.titel} farbe={fach(s.fachId)?.farbe} />
                        {s.titel}
                      </p>
                      <p className="tisch-meta">Klausur {s.wann}</p>
                    </div>
                    <div>
                      <span className="tisch-balken" style={{ "--c": fachFarbe(fach(s.fachId)?.farbe) ?? "var(--text)", "--anteil": s.anteil } as CSSProperties} role="img" aria-label={`${Math.round(s.anteil * 100)} Prozent sitzen`}>
                        <i />
                      </span>
                      <p className="tisch-meta">{s.dosis}</p>
                    </div>
                    {s.faellig ? (
                      <Link className="knopf neben" href={s.fachId ? `/karteikarten/lernen?fachId=${s.fachId}` : "/karteikarten/lernen"}>
                        Lernrunde starten
                      </Link>
                    ) : (
                      <span />
                    )}
                  </li>
                ) : (
                  <li key={s.id} className="tisch-lz-leer">
                    {s.titel}, Klausur {s.wann}: noch keine Karten.{" "}
                    <Link className="tisch-link" href="/karteikarten">
                      Karten anlegen
                    </Link>
                  </li>
                ),
              )}
            </ul>
          ) : (
            <p className="tisch-meta">Keine Prüfung eingetragen.</p>
          )}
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

        {d.dateien.length ? (
          <section className="tisch-zuletzt" aria-labelledby="tisch-zuletzt-titel">
            <h2 id="tisch-zuletzt-titel" className="tisch-abschnitt">
              Zuletzt geöffnet
            </h2>
            <ul>
              {d.dateien.slice(0, 3).map((f) => {
                const typ = dateiTyp(f.mime_typ, f.name);
                return (
                  <li key={f.id}>
                    <Link href={typ === "PDF" ? `/pdf-reader/${f.id}` : "/dateiablage"}>
                      <span className="tisch-zuletzt-name">{kuerzen(f.name.replace(/\.[^.]+$/, ""), 48)}</span>
                      <span className="tisch-meta">
                        {typ}, {zuletztText(f.geaendert_am, jetzt)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
