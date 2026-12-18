"use client";

import { fachFarbe } from "@/lib/fach-farben";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { quizErstellen, quizLoeschen, quizNochmal } from "@/app/(hubs)/karteikarten/quiz-actions";
import { Icon } from "@/components/nav-icon";
import { Zustand } from "@/components/zustand";
import { QuellenWahl, type Fach, type QuellOption, type QuellWahl } from "@/components/quiz/quellen-wahl";
import { inDenPapierkorb } from "@/components/rueckfrage";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { EINSTELLUNGEN_STANDARD, FRAGE_TYPEN, TYP_NAME, type FrageTyp, type QuizEinstellungen, type QuizStatus } from "@/lib/ki/quiz";
import { fehlerMelden, track } from "@/lib/analytics";
import { useLoeschen } from "@/lib/hubs/use-loeschen";
import { ohneAusgeblendete } from "@/lib/loeschen";

export type QuizKachel = {
  id: string;
  titel: string;
  fach_id: string | null;
  anzahl: number;
  versuche: number;
  bester: number | null;
  letzter: number | null;
  schwaechen: number;
  status: QuizStatus;
  fehler: string | null;
};

/** Karteikarten-Hub: Quiz wie Quizgecko – mehrere Fragetypen, KI-Bewertung, Schwächen üben */
export function QuizBereich({ quizze: alleQuizze, faecher, optionen, kiVerfuegbar }: { quizze: QuizKachel[]; faecher: Fach[]; optionen: QuellOption[]; kiVerfuegbar: boolean }) {
  const [neu, setNeu] = useState(false);
  // Fach, mit dem „Neues Quiz“ öffnet (aus einem Band im Himmel, Aufgabe 15)
  const [neuFach, setNeuFach] = useState<string | null>(null);
  const [loeschfehler, setLoeschfehler] = useState("");
  const ausblenden = useLoeschen(alleQuizze.map((q) => q.id));
  // FEA-140: Gelöschte Quizze verschwinden sofort
  const quizze = ohneAusgeblendete(alleQuizze, ausblenden.ausgeblendet, (q) => q.id);
  const [nochmalLaeuft, setNochmalLaeuft] = useState<string | null>(null);
  const router = useRouter();

  // Solange ein Quiz im Hintergrund erstellt wird, die Liste alle 4 s neu laden
  const laufend = quizze.some((q) => q.status === "in_bearbeitung");
  useEffect(() => {
    if (!laufend) return;
    const id = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(id);
  }, [laufend, router]);

  async function loeschen(q: QuizKachel, direkt = false) {
    if (!direkt && !(await inDenPapierkorb(`Das Quiz „${q.titel}“`))) return;
    setLoeschfehler("");
    const fehler = `„${q.titel}“ konnte nicht in den Papierkorb verschoben werden.`;
    try {
      await ausblenden.loeschen(q.id, async () => {
        const ergebnis = await quizLoeschen(q.id);
        if (!ergebnis.ok) throw new Error("quiz_loeschen");
      });
    } catch {
      setLoeschfehler(fehler);
    }
  }

  function nochmal(q: QuizKachel) {
    setNochmalLaeuft(q.id);
    setLoeschfehler("");
    quizNochmal(q.id)
      .then((a) => {
        setNochmalLaeuft(null);
        if (a.ok) router.refresh();
        else setLoeschfehler(a.fehler);
      })
      .catch((err) => {
        setNochmalLaeuft(null);
        fehlerMelden(err, { ort: "quiz_nochmal" });
        setLoeschfehler("Das hat nicht geklappt.");
      });
  }

  // Aus der Befehlspalette (Strg+O): „…?neu=quiz“ öffnet gleich den Dialog
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("neu") !== "quiz" || !kiVerfuegbar) return;
    url.searchParams.delete("neu");
    window.history.replaceState(null, "", url.pathname + url.search);
    const id = window.setTimeout(() => setNeu(true), 0);
    return () => window.clearTimeout(id);
  }, [kiVerfuegbar]);

  // Himmel (dunkles Design): „Neues Quiz“ am Ende eines Bandes öffnet diesen Dialog mit dem Fach des Bandes
  useEffect(() => {
    const oeffnen = (e: Event) => {
      setNeuFach((e as CustomEvent<{ fachId: string | null }>).detail?.fachId ?? null);
      setNeu(true);
    };
    window.addEventListener("quiz-neu", oeffnen);
    return () => window.removeEventListener("quiz-neu", oeffnen);
  }, []);

  // Fach-Filter aus dem Kopf der Karteikarten gilt auch hier
  const fachFilter = useSearchParams().get("fachId");
  const sichtbar = fachFilter ? quizze.filter((q) => q.fach_id === fachFilter) : quizze;

  const neuKnopf = kiVerfuegbar && (
    <button
      type="button"
      className="knopf neben klein"
      onClick={() => {
        setNeuFach(null);
        setNeu(true);
      }}
    >
      <Icon name="plus" groesse={16} />
      Neues Quiz
    </button>
  );

  return (
    <section className="kk-abschnitt" aria-labelledby="qz-titel">
      <div className="abschnitt-kopf">
        <h2 id="qz-titel" className="abschnitt-titel">
          Quiz
        </h2>
        <span className="abschnitt-info">aus deinen Skripten und Notizen, freie Antworten bewertet Studio</span>
        {sichtbar.length > 0 && <span className="rechts">{neuKnopf}</span>}
      </div>
      {loeschfehler && <p className="formular-fehler" role="alert">{loeschfehler}</p>}
      {quizze.length === 0 ? (
        <Zustand art="leer" icon="ziel" titel="Noch kein Quiz." region ebene={3} aktion={neuKnopf}>
          Lass dich aus einem Fach oder einzelnen PDFs abfragen: Multiple Choice, Wahr oder falsch, Lückentext, Zuordnen und freie Antworten.
        </Zustand>
      ) : sichtbar.length === 0 ? (
        <Zustand art="leer" icon="ziel" titel="In diesem Fach gibt es noch kein Quiz." region ebene={3} aktion={neuKnopf} />
      ) : (
        <ul className="entry-list">
          {sichtbar.map((q) => {
            const fach = faecher.find((f) => f.id === q.fach_id);
            const zahlen = [
              fach?.name ?? "Ohne Fach",
              `${q.anzahl} Fragen`,
              q.bester !== null && `bestes ${q.bester} %`,
              q.letzter !== null && `zuletzt ${q.letzter} %`,
              q.schwaechen > 0 && `${q.schwaechen} ${q.schwaechen === 1 ? "Schwäche" : "Schwächen"}`,
            ].filter(Boolean);
            const meta = q.status === "in_bearbeitung" ? (fach?.name ?? "Ohne Fach") : q.status === "fehler" && q.fehler ? q.fehler : zahlen.join(", ");
            return (
              <li key={q.id} className="entry-row fach-zeile">
                <span className="fach-farbe" style={{ "--c": fachFarbe(fach?.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden />
                <div className="entry-info">
                  <Link href={`/karteikarten/quiz/${q.id}`} className="entry-title kk-name">
                    {q.titel}
                  </Link>
                  <span className={`entry-meta${q.status === "fehler" ? " qz-fehler-meta" : ""}`}>{meta}</span>
                </div>
                <div className="entry-actions">
                  {q.status === "in_bearbeitung" ? (
                    <>
                      <span className="qz-erstellt-info" role="status">
                        <Icon name="studio" groesse={16} />
                        wird erstellt …
                      </span>
                      {/* Auch während der Erstellung löschbar (z. B. wenn es hängt) */}
                      <DreiPunkteMenue
                        label={`Weitere Aktionen für Quiz „${q.titel}“`}
                        punkte={[{ label: "In den Papierkorb", icon: "loeschen", gefahr: true, onClick: () => void loeschen(q) }]}
                      />
                    </>
                  ) : q.status === "fehler" ? (
                    <>
                      <button type="button" className="knopf neben klein" aria-busy={nochmalLaeuft === q.id} disabled={nochmalLaeuft === q.id} onClick={() => nochmal(q)}>
                        {nochmalLaeuft === q.id ? "Startet" : "Nochmal versuchen"}
                      </button>
                      <button type="button" className="knopf leise klein" onClick={() => void loeschen(q, true)}>
                        Löschen
                      </button>
                    </>
                  ) : (
                    <>
                      {q.schwaechen > 0 && (
                        <Link href={`/karteikarten/quiz/${q.id}?modus=schwaechen`} className="knopf leise klein">
                          Schwächen üben
                        </Link>
                      )}
                      <Link href={`/karteikarten/quiz/${q.id}`} className="knopf neben klein">
                        {q.versuche ? "Nochmal" : "Starten"}
                      </Link>
                      {/* Papierkorb im Menü statt als roter Knopf in jeder Zeile (Aufgabe 4, B3/B4) */}
                      <DreiPunkteMenue
                        label={`Weitere Aktionen für Quiz „${q.titel}“`}
                        punkte={[{ label: "In den Papierkorb", icon: "loeschen", gefahr: true, onClick: () => void loeschen(q) }]}
                      />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {neu && <QuizNeuDialog faecher={faecher} optionen={optionen} startFachId={neuFach} onSchliessen={() => setNeu(false)} />}
    </section>
  );
}

function QuizNeuDialog({
  faecher,
  optionen,
  startFachId = null,
  onSchliessen,
}: {
  faecher: Fach[];
  optionen: QuellOption[];
  startFachId?: string | null;
  onSchliessen: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [wahl, setWahl] = useState<QuellWahl>({ fachId: startFachId, quellen: [] });
  const [einst, setEinst] = useState<QuizEinstellungen>(EINSTELLUNGEN_STANDARD);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  function typUmschalten(t: FrageTyp) {
    setEinst((e) => {
      const typen = e.typen.includes(t) ? e.typen.filter((x) => x !== t) : [...e.typen, t];
      return { ...e, typen: typen.length ? typen : e.typen };
    });
  }

  async function erstellen(e: React.FormEvent) {
    e.preventDefault();
    if (!wahl.quellen.length && !wahl.fachId) return setFehler("Wähle ein Fach oder mindestens eine PDF/Notiz.");
    setFehler(null);
    setLaeuft(true);
    try {
      const a = await quizErstellen({ quellen: wahl.quellen, fachId: wahl.fachId, einstellungen: einst });
      if (!a.ok) {
        setFehler(a.fehler);
        setLaeuft(false);
        return;
      }
      track("quiz_erstellt", { anzahl: einst.anzahl, typen: einst.typen.join(","), schwierigkeit: einst.schwierigkeit });
      // Nicht weiterleiten: Quiz entsteht im Hintergrund, Liste zeigt „wird erstellt …“
      onSchliessen();
      router.refresh();
    } catch (err) {
      fehlerMelden(err, { ort: "quiz_erstellen" });
      setFehler("Das hat nicht geklappt. Bitte versuch es noch einmal.");
      setLaeuft(false);
    }
  }

  return (
    <dialog
      ref={ref}
      className="formular-dialog"
      aria-labelledby="quiz-neu-titel"
      onCancel={(e) => {
        e.preventDefault();
        if (!laeuft) onSchliessen();
      }}
    >
      <form onSubmit={erstellen} className="crud-form">
        <h3 id="quiz-neu-titel">Neues Quiz</h3>
        <QuellenWahl faecher={faecher} optionen={optionen} wert={wahl} onAendern={setWahl} />
        <Auswahl
          name="Fragen"
          werte={ANZAHLEN.map((n) => [n, String(n)])}
          wert={einst.anzahl}
          onWahl={(anzahl) => setEinst({ ...einst, anzahl })}
        />
        <Auswahl
          name="Schwierigkeit"
          werte={[
            ["leicht", "Leicht"],
            ["mittel", "Mittel"],
            ["schwer", "Schwer"],
          ]}
          wert={einst.schwierigkeit}
          onWahl={(schwierigkeit) => setEinst({ ...einst, schwierigkeit })}
        />
        <span className="qz-feld-titel" id="qz-typen">
          Fragetypen
        </span>
        <div className="qz-typen" role="group" aria-labelledby="qz-typen">
          {FRAGE_TYPEN.map((t) => (
            <button key={t} type="button" className="filter-chip" aria-pressed={einst.typen.includes(t)} onClick={() => typUmschalten(t)}>
              {TYP_NAME[t]}
            </button>
          ))}
        </div>
        {/* Optionaler Schwerpunkt, den die Person üben will (FEA-137) */}
        <label className="qz-feld-titel" htmlFor="qz-fokus">
          Was willst du üben? (optional)
        </label>
        <input
          id="qz-fokus"
          placeholder="z. B. Rekursion, Laufzeitanalyse"
          value={einst.fokus}
          maxLength={300}
          disabled={laeuft}
          onChange={(e) => setEinst({ ...einst, fokus: e.target.value })}
        />
        {fehler && (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        )}
        {laeuft && <p className="qz-hinweis">Dein Material wird vorbereitet. Das Quiz entsteht danach im Hintergrund, du kannst weiterarbeiten.</p>}
        <div className="crud-form-actions">
          <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft}>
            {laeuft ? "Wird gestartet" : "Quiz erstellen"}
          </button>
          <button type="button" className="knopf leise" onClick={onSchliessen} disabled={laeuft}>
            Abbrechen
          </button>
        </div>
      </form>
    </dialog>
  );
}

const ANZAHLEN = [5, 10, 15, 20, 30];

/** Eine Wahl aus wenigen Werten als Segment (Fragen, Schwierigkeit, Länge) */
export function Auswahl<T extends string | number>({
  name,
  werte,
  wert,
  onWahl,
}: {
  name: string;
  werte: [T, string][];
  wert: T;
  onWahl: (w: T) => void;
}) {
  return (
    <div className="qz-feld" role="group" aria-label={name}>
      <span className="qz-feld-titel" aria-hidden>
        {name}
      </span>
      <span className="segment">
        {werte.map(([w, text]) => (
          <button key={w} type="button" aria-pressed={wert === w} onClick={() => onWahl(w)}>
            {text}
          </button>
        ))}
      </span>
    </div>
  );
}
