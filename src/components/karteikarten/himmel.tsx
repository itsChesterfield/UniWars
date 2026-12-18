"use client";

import { fachFarbe } from "@/lib/fach-farben";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { quizLoeschen, quizNochmal } from "@/app/(hubs)/karteikarten/quiz-actions";
import { useLoeschen } from "@/lib/hubs/use-loeschen";
import { ohneAusgeblendete } from "@/lib/loeschen";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { Icon } from "@/components/nav-icon";
import { meldung } from "@/components/meldung";
import { inDenPapierkorb } from "@/components/rueckfrage";
import { AbrufartWahl } from "@/components/karteikarten/abrufart-wahl";
import { SternbildBild } from "@/components/karteikarten/sternbild";
import type { KartenVorschlag, StapelKachel } from "@/components/karteikarten/stapel-uebersicht";
import type { QuizKachel } from "@/components/quiz/quiz-bereich";
import type { FachOption } from "@/lib/fach-option";
import { nachFachGruppieren } from "@/lib/fach-gruppen";
import { stand, sternbild, type SternKarte } from "@/lib/karteikarten/sternbild";
import { sortieren, type Sortierung } from "@/lib/karteikarten/sortierung";
import { fehlerMelden, track } from "@/lib/analytics";
import { bewegungReduziert } from "@/lib/personalisierung-store";

export type QuizZeiten = Record<string, { erstellt_am: string; geaendert_am: string }>;

type Ding =
  | { art: "stapel"; id: string; name: string; faellig: number; groesse: number; geaendert_am: string; erstellt_am: string; stapel: StapelKachel }
  | { art: "quiz"; id: string; name: string; faellig: number; groesse: number; geaendert_am: string; erstellt_am: string; quiz: QuizKachel };

const B = 200;
const H = 112;
const farbe = (f: FachOption | null) => ({ "--c": fachFarbe(f?.farbe) ?? "var(--text-3)" }) as CSSProperties;
const karten = (n: number) => `${n} ${n === 1 ? "Karte" : "Karten"}`;

/**
 * Karteikarten-Übersicht im dunklen Design (Aufgabe 15, Entwurf E): ein Himmelsband pro Fach,
 * jeder Stapel ein Sternbild, jedes Quiz eine Umlaufbahn. Rechts das Seitenpanel zur Auswahl.
 * Im hellen Design bleibt die Liste (StapelUebersicht).
 */
export function Himmel({
  stapel,
  kartenJeStapel,
  quizze: alleQuizze,
  quizZeiten,
  faecher,
  vorschlaege,
  sortierung,
  fachFilter,
  kiVerfuegbar,
  neuerStapel,
  bearbeiten,
  loeschen,
}: {
  stapel: StapelKachel[];
  kartenJeStapel: Record<string, SternKarte[]>;
  quizze: QuizKachel[];
  quizZeiten: QuizZeiten;
  faecher: FachOption[];
  vorschlaege: KartenVorschlag[];
  sortierung: Sortierung;
  fachFilter: string | null;
  kiVerfuegbar: boolean;
  neuerStapel: (fachId: string | null) => void;
  bearbeiten: (s: StapelKachel) => void;
  loeschen: (s: StapelKachel) => void;
}) {
  const router = useRouter();
  const quizAusblenden = useLoeschen(alleQuizze.map((q) => q.id));
  // FEA-140: Gelöschte Quizze verschwinden sofort
  const quizze = ohneAusgeblendete(alleQuizze, quizAusblenden.ausgeblendet, (q) => q.id);
  const jetzt = useMemo(() => new Date(), []);
  const bilder = useMemo(() => Object.fromEntries(stapel.map((s) => [s.id, sternbild(kartenJeStapel[s.id] ?? [], jetzt)])), [stapel, kartenJeStapel, jetzt]);
  const staende = useMemo(() => Object.fromEntries(stapel.map((s) => [s.id, stand(kartenJeStapel[s.id] ?? [], jetzt)])), [stapel, kartenJeStapel, jetzt]);

  const dinge: Ding[] = [
    ...stapel
      .filter((s) => !fachFilter || s.fach_id === fachFilter)
      .map((s) => ({ art: "stapel" as const, id: s.id, name: s.name, faellig: s.faellig, groesse: s.anzahl, geaendert_am: s.geaendert_am, erstellt_am: s.erstellt_am, stapel: s })),
    ...quizze
      .filter((q) => !fachFilter || q.fach_id === fachFilter)
      .map((q) => ({
        art: "quiz" as const,
        id: q.id,
        name: q.titel,
        faellig: 0,
        groesse: q.anzahl,
        geaendert_am: quizZeiten[q.id]?.geaendert_am ?? "",
        erstellt_am: quizZeiten[q.id]?.erstellt_am ?? "",
        quiz: q,
      })),
  ];
  const fachVon = (d: Ding) => (d.art === "stapel" ? d.stapel.fach_id : d.quiz.fach_id);
  const faelligIn = (l: Ding[]) => l.reduce((n, d) => n + d.faellig, 0);
  const baender = nachFachGruppieren(dinge, fachVon, faecher)
    .map((g) => ({ ...g, eintraege: sortieren(g.eintraege, sortierung) }))
    .sort((a, b) => Number(a.fach === null) - Number(b.fach === null) || faelligIn(b.eintraege) - faelligIn(a.eintraege));

  // Ohne eigene Wahl zeigt das Panel den Vorschlag (meiste fällige Karten, nächste Prüfung)
  const vorschlagId = vorschlaege.find((v) => dinge.some((d) => d.id === v.stapelId))?.stapelId ?? baender[0]?.eintraege[0]?.id ?? null;
  const [wahl, setWahl] = useState<string | null>(null);
  const [vonHand, setVonHand] = useState(false);
  const gewaehlt = dinge.find((d) => d.id === (wahl ?? vorschlagId)) ?? null;
  const gewaehltFach = gewaehlt ? (faecher.find((f) => f.id === fachVon(gewaehlt)) ?? null) : null;

  function waehlen(id: string) {
    setWahl(id);
    setVonHand(true);
  }

  async function quizWeg(q: QuizKachel) {
    if (!(await inDenPapierkorb(`Das Quiz „${q.titel}“`))) return;
    try {
      await quizAusblenden.loeschen(q.id, async () => {
        const a = await quizLoeschen(q.id);
        if (!a.ok) throw new Error("quiz_loeschen");
      });
    } catch (err) {
      fehlerMelden(err, { ort: "himmel_quiz_loeschen" });
      meldung(`„${q.titel}“ konnte nicht in den Papierkorb verschoben werden.`, "fehler");
    }
  }

  async function quizErneut(q: QuizKachel) {
    try {
      const a = await quizNochmal(q.id);
      if (!a.ok) return meldung(a.fehler, "fehler");
      router.refresh();
    } catch (err) {
      fehlerMelden(err, { ort: "himmel_quiz_nochmal" });
      meldung("Das hat nicht geklappt.", "fehler", () => void quizErneut(q));
    }
  }

  const neuesQuiz = (fachId: string | null) => window.dispatchEvent(new CustomEvent("quiz-neu", { detail: { fachId } }));

  return (
    <div className="kk-himmel">
      <div className="kk-baender">
        {baender.map(({ fach, eintraege }) => {
          const id = `kk-band-${fach?.id ?? "ohne"}`;
          const s = eintraege.filter((d) => d.art === "stapel").length;
          const q = eintraege.length - s;
          const f = faelligIn(eintraege);
          return (
            <section key={id} className="kk-band" aria-labelledby={id}>
              <div className="kk-band-kopf">
                <i className="menue-farbe" style={farbe(fach)} aria-hidden />
                <h2 id={id}>{fach?.name ?? "Ohne Fach"}</h2>
                <span className="kk-band-zusatz">
                  {f > 0 && <span className="kk-akzent">{f} fällig, </span>}
                  {s} Stapel{q > 0 && `, ${q} Quiz`}
                </span>
                {/* Anlegen im Kopf des Fachs statt am Ende der Reihe: dort wurden die Knöpfe beim Scrollen angeschnitten */}
                <span className="kk-band-neu">
                  <button type="button" className="knopf leise klein" onClick={() => neuerStapel(fach?.id ?? null)}>
                    <Icon name="plus" groesse={16} />
                    Neuer Stapel
                  </button>
                  {kiVerfuegbar && (
                    <button type="button" className="knopf leise klein" onClick={() => neuesQuiz(fach?.id ?? null)}>
                      <Icon name="plus" groesse={16} />
                      Neues Quiz
                    </button>
                  )}
                </span>
              </div>
              <Reihe beschriftung={fach?.name ?? "Ohne Fach"}>
                {eintraege.map((d) => (
                  <li key={d.id} className={`kk-ding${d.faellig > 0 ? " faellig" : ""}`}>
                    <button
                      type="button"
                      className="kk-ding-wahl"
                      aria-pressed={gewaehlt?.id === d.id}
                      onClick={() => waehlen(d.id)}
                      onDoubleClick={() => router.push(d.art === "stapel" ? `/karteikarten/${d.id}/lernen` : `/karteikarten/quiz/${d.id}`)}
                    >
                      {d.art === "stapel" ? (
                        <SternbildBild bild={bilder[d.id]} breite={B} hoehe={H} />
                      ) : (
                        <Umlaufbahn quiz={d.quiz} />
                      )}
                      <span className="kk-ding-name">{d.name}</span>
                      <span className="kk-ding-meta">{d.art === "stapel" ? <StapelMeta s={d.stapel} sitzt={staende[d.id]?.sitzt ?? 0} /> : quizMeta(d.quiz)}</span>
                    </button>
                    <DreiPunkteMenue
                      klasse="kk-ding-mehr"
                      label={`Weitere Aktionen für ${d.name}`}
                      punkte={
                        d.art === "stapel"
                          ? [
                              { label: "Bearbeiten", onClick: () => bearbeiten(d.stapel) },
                              { label: "In den Papierkorb", onClick: () => loeschen(d.stapel), gefahr: true },
                            ]
                          : [{ label: "In den Papierkorb", icon: "loeschen", gefahr: true, onClick: () => void quizWeg(d.quiz) }]
                      }
                    />
                  </li>
                ))}
              </Reihe>
            </section>
          );
        })}
      </div>

      {gewaehlt && (
        <aside className="kk-panel" aria-label={`Auswahl: ${gewaehlt.name}`} data-offen={vonHand || undefined} key={gewaehlt.id}>
          <div className="kk-panel-kopf">
            <span className="kk-panel-fach">
              <i className="menue-farbe" style={farbe(gewaehltFach)} aria-hidden />
              {gewaehltFach?.name ?? "Ohne Fach"}
            </span>
            <button type="button" className="knopf leise klein nur-symbol kk-panel-zu" aria-label="Auswahl schließen" onClick={() => setVonHand(false)}>
              <Icon name="schliessen" groesse={16} />
            </button>
          </div>
          <h2 className="kk-panel-titel">{gewaehlt.name}</h2>
          {gewaehlt.art === "stapel" ? (
            <StapelPanel
              s={gewaehlt.stapel}
              sitzt={staende[gewaehlt.id]?.sitzt ?? 0}
              hartnaeckig={staende[gewaehlt.id]?.hartnaeckig ?? 0}
              gruende={(vorschlaege.find((v) => v.stapelId === gewaehlt.id)?.gruende ?? []).filter((g) => !g.includes("Wiederholung"))}
            />
          ) : (
            <QuizPanel q={gewaehlt.quiz} erneut={() => void quizErneut(gewaehlt.quiz)} />
          )}
        </aside>
      )}
    </div>
  );
}

function StapelMeta({ s, sitzt }: { s: StapelKachel; sitzt: number }) {
  if (s.anzahl === 0) return <>Noch keine Karten</>;
  return (
    <>
      {s.faellig > 0 && <span className="kk-akzent">{s.faellig} fällig, </span>}
      {sitzt > 0 ? `${sitzt} von ${s.anzahl} sitzen` : karten(s.anzahl)}
    </>
  );
}

function quizMeta(q: QuizKachel): string {
  if (q.status === "in_bearbeitung") return "Wird erstellt";
  if (q.status === "fehler") return "Ließ sich nicht erstellen";
  return `${q.anzahl} Fragen${q.bester !== null ? `, bestes ${q.bester} %` : ""}`;
}

function StapelPanel({ s, sitzt, hartnaeckig, gruende }: { s: StapelKachel; sitzt: number; hartnaeckig: number; gruende: string[] }) {
  const titel = `kk-abruf-${s.id}`;
  return (
    <>
      <p className="kk-panel-satz">
        {s.anzahl === 0
          ? "Noch keine Karten. Leg die ersten an, dann erscheint hier das Sternbild."
          : `${karten(s.anzahl)}, davon ${s.faellig} fällig und ${sitzt} ${sitzt === 1 ? "sitzt" : "sitzen"} schon.`}
        {gruende.length > 0 && <span className="kk-panel-grund"> {gruende.join(", ")}.</span>}
      </p>
      {hartnaeckig > 0 && (
        <p className="kk-panel-satz kk-panel-hartnaeckig">
          {hartnaeckig === 1 ? "Eine Karte will" : `${hartnaeckig} Karten wollen`} nicht sitzen. In der Runde kannst du sie teilen oder umformulieren.
        </p>
      )}
      {s.anzahl > 0 && (
        <div className="kk-panel-abschnitt">
          <span className="kk-panel-unter" id={titel}>
            Abfragen mit
          </span>
          <AbrufartWahl stapelId={s.id} titelId={titel} />
        </div>
      )}
      <div className="kk-panel-knoepfe">
        {s.anzahl > 0 ? (
          <>
            <Link href={`/karteikarten/${s.id}/lernen`} className="knopf neben" onClick={() => track("kk_himmel_lernen", { faellig: s.faellig })}>
              {s.faellig > 0 ? "Lernen" : "Trotzdem lernen"}
            </Link>
            <Link href={`/karteikarten/${s.id}`} className="knopf leise">
              Karten ansehen
            </Link>
          </>
        ) : (
          <Link href={`/karteikarten/${s.id}`} className="knopf neben">
            Karten anlegen
          </Link>
        )}
      </div>
    </>
  );
}

function QuizPanel({ q, erneut }: { q: QuizKachel; erneut: () => void }) {
  if (q.status === "in_bearbeitung")
    return (
      <p className="kk-panel-satz" role="status">
        Das Quiz entsteht gerade im Hintergrund. Du kannst weiterarbeiten, die Umlaufbahn füllt sich, sobald es fertig ist.
      </p>
    );
  if (q.status === "fehler")
    return (
      <>
        <p className="kk-panel-satz">{q.fehler ?? "Das Quiz ließ sich nicht erstellen."}</p>
        <div className="kk-panel-knoepfe">
          <button type="button" className="knopf neben" onClick={erneut}>
            Nochmal versuchen
          </button>
        </div>
      </>
    );
  return (
    <>
      <p className="kk-panel-satz">
        {q.anzahl} Fragen.{" "}
        {q.bester !== null ? `Dein bestes Ergebnis: ${q.bester} %. Die Umlaufbahn füllt sich damit.` : "Noch nicht gespielt. Die Umlaufbahn füllt sich mit deinem besten Ergebnis."}
        {q.schwaechen > 0 && ` ${q.schwaechen} ${q.schwaechen === 1 ? "Frage sitzt" : "Fragen sitzen"} noch nicht.`}
      </p>
      <div className="kk-panel-knoepfe">
        <Link href={`/karteikarten/quiz/${q.id}`} className="knopf neben">
          {q.versuche ? "Nochmal spielen" : "Quiz starten"}
        </Link>
        {q.schwaechen > 0 && (
          <Link href={`/karteikarten/quiz/${q.id}?modus=schwaechen`} className="knopf leise">
            Schwächen üben
          </Link>
        )}
      </div>
    </>
  );
}

/**
 * Quiz als Umlaufbahn: ein Punkt pro Frage (höchstens 24), so viele leuchten golden, wie das beste Ergebnis sagt.
 * Entsteht das Quiz noch, kreisen die Punkte langsam; ist es fehlgeschlagen, bleibt nur die gestrichelte Bahn.
 */
function Umlaufbahn({ quiz }: { quiz: QuizKachel }) {
  const n = Math.max(6, Math.min(24, quiz.anzahl || 12));
  const hell = quiz.status === "fertig" && quiz.bester !== null ? Math.round((quiz.bester / 100) * n) : 0;
  const rx = 64;
  const ry = 20;
  const neig = (-12 * Math.PI) / 180;
  const punkte = Array.from({ length: n }, (_, i) => {
    const w = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const x = Math.cos(w) * rx;
    const y = Math.sin(w) * ry;
    return { x: +(B / 2 + x * Math.cos(neig) - y * Math.sin(neig)).toFixed(1), y: +(H / 2 + x * Math.sin(neig) + y * Math.cos(neig)).toFixed(1) };
  });
  return (
    <svg className={`sb kk-umlauf ${quiz.status}`} viewBox={`0 0 ${B} ${H}`} aria-hidden>
      <ellipse className="kk-umlauf-bahn" cx={B / 2} cy={H / 2} rx={rx} ry={ry} transform={`rotate(-12 ${B / 2} ${H / 2})`} />
      <circle className="kk-umlauf-mitte" cx={B / 2} cy={H / 2} r={6} />
      {quiz.status !== "fehler" && (
        <g className="kk-umlauf-punkte">
          {punkte.map((p, i) => (
            <circle key={i} className={`sb-kern ${i < hell ? "sicher" : "neu"}`} cx={p.x} cy={p.y} r={i < hell ? 2.4 : 1.6} />
          ))}
        </g>
      )}
    </svg>
  );
}

/**
 * Waagerechte Reihe eines Bandes. Mit der Maus scrollt man über die Pfeile am Rand (erscheinen nur, wenn mehr da ist),
 * mit Touch und Trackpad direkt; Umschalt plus Mausrad geht wie überall.
 */
function Reihe({ beschriftung, children }: { beschriftung: string; children: ReactNode }) {
  const liste = useRef<HTMLUListElement>(null);
  const [rand, setRand] = useState({ links: false, rechts: false });

  useEffect(() => {
    const el = liste.current;
    if (!el) return;
    const messen = () => setRand({ links: el.scrollLeft > 4, rechts: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    el.addEventListener("scroll", messen, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", messen);
    };
  }, []);

  const schieben = (richtung: 1 | -1) => {
    const el = liste.current;
    if (el) el.scrollBy({ left: richtung * el.clientWidth * 0.8, behavior: bewegungReduziert() ? "auto" : "smooth" });
  };

  return (
    <div className="kk-reihe-rahmen" data-links={rand.links || undefined} data-rechts={rand.rechts || undefined}>
      <ul className="kk-reihe" ref={liste} aria-label={beschriftung}>
        {children}
      </ul>
      {rand.links && (
        <button type="button" className="knopf leise klein nur-symbol kk-reihe-pfeil links" aria-label={`${beschriftung}: weiter nach links`} onClick={() => schieben(-1)}>
          <Icon name="pfeil-links" groesse={16} />
        </button>
      )}
      {rand.rechts && (
        <button type="button" className="knopf leise klein nur-symbol kk-reihe-pfeil rechts" aria-label={`${beschriftung}: weiter nach rechts`} onClick={() => schieben(1)}>
          <Icon name="pfeil-rechts" groesse={16} />
        </button>
      )}
    </div>
  );
}
