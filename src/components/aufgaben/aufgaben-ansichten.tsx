"use client";

import { useEffect, useMemo, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { toggleTodoErledigt, deleteTodo } from "@/app/todo/actions";
import { toggleDeadlineErledigt, deleteDeadline } from "@/app/deadline/actions";
import { deletePruefung } from "@/app/pruefung/actions";
import { fokusMinutenJeAufgabe, zeitVergleichText, type FokusSitzung } from "@/lib/fokus-zeit";
import { ART_NAMEN, aufgabeSchluessel, fortschrittProzent, type Aufgabe } from "@/lib/aufgabe";
import { istOffen, zeitraumAbgelaufen } from "@/lib/aufgabe-regeln";
import { ORDNER, aufgabenAusZeilen, ordnerInhalt, type OrdnerArt } from "@/lib/aufgaben-liste";
import { dringlichkeitGrund, elternHeuteDran } from "@/lib/dringlichkeit";
import { absolutesDatum, restMillisekunden, restzeitGross } from "@/lib/countdown";
import { fachFarbe } from "@/lib/fach-farben";
import type { FachOption } from "@/lib/fach-option";
import type { Tables } from "@/lib/supabase/types";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import { useAblegenNachHaken } from "@/components/aufgaben-ablage";
import { DreiPunkteMenue, type MenuePunkt } from "@/components/hubs/drei-punkte-menue";
import { DeadlineTeilen } from "@/components/deadline-teilen";
import { TodoUnterpunkte } from "@/components/todo-unterpunkte";
import { Unteraufgaben, unteraufgabeAnlegen } from "@/components/unteraufgaben";
import { Zustand } from "@/components/zustand";
import { ErfassenKnopf } from "@/components/erfassen-knopf";
import { rueckfrage } from "@/components/rueckfrage";
import { meldung } from "@/components/meldung";
import { useLoeschen } from "@/lib/hubs/use-loeschen";
import { ohneAusgeblendete } from "@/lib/loeschen";
import { AufgabeBearbeiten, NeuPlanen } from "@/components/aufgaben/aufgabe-dialoge";
import { inboxErinnerungenGelesen } from "@/app/benachrichtigung/actions";
import { inboxText } from "@/lib/erinnerungen";
import { AusVorlage, VorlageSpeichern, VorlagenVerwalten } from "@/components/aufgaben/vorlagen";
import { Icon } from "@/components/nav-icon";
import { vorlageAusAufgabe } from "@/lib/vorlage";

const WICHTIGKEIT_TEXT = { HOCH: "wichtig", MITTEL: null, NIEDRIG: "unwichtig" } as const;

/** Text, wenn ein Ordner leer ist */
const LEER: Record<OrdnerArt, string> = {
  abgaben: "Keine offene Abgabe.",
  pruefungen: "Keine anstehende Prüfung.",
  aufgaben: "Nichts Offenes. Neue Aufgaben erfasst du mit Strg+O.",
  inbox: "Die Inbox ist leer. Aufgaben ohne Fach oder ohne „Fertig bis“ landen hier, bis du sie einplanst.",
  ueberfaellig: "Nichts überfällig. Was mehr als zwei Tage über der Deadline liegt, sammelt sich hier.",
  erledigt: "Diese Woche noch nichts erledigt. Abgehaktes erscheint hier bis Sonntag.",
};

/** Am Anfang offen: Abgaben, Prüfungen, Aufgaben und die Inbox; Überfällig und Erledigt zugeklappt. */
const START_OFFEN: Record<OrdnerArt, boolean> = { abgaben: true, pruefungen: true, aufgaben: true, inbox: true, ueberfaellig: false, erledigt: false };

export function AufgabenAnsichten({
  deadlines,
  todos,
  pruefungen,
  noten,
  faecher,
  userId,
  serverJetzt,
  startAnsicht = null,
  inboxErinnerung = false,
  fokusSitzungen = [],
}: {
  deadlines: Tables<"deadline">[];
  todos: Tables<"todo">[];
  pruefungen: Tables<"pruefung">[];
  noten: Tables<"note">[];
  faecher: FachOption[];
  userId: string;
  serverJetzt: string;
  /** Aus der Adresse (?ansicht=inbox), z. B. von der Inbox-Erinnerung in der Glocke */
  startAnsicht?: string | null;
  /** Ungelesene Inbox-Erinnerung: wird gelesen, sobald die Inbox offen ist */
  inboxErinnerung?: boolean;
  /** Paket 8: eigene Fokus-Sitzungen, für „geschätzt gegen echt“ an der Zeile */
  fokusSitzungen?: FokusSitzung[];
}) {
  const router = useRouter();
  const jetzt = useMemo(() => new Date(serverJetzt), [serverJetzt]);
  const [offen, setOffen] = useState<Record<OrdnerArt, boolean>>(() => ({
    ...START_OFFEN,
    ...(startAnsicht === "inbox" || startAnsicht === "ueberfaellig" || startAnsicht === "erledigt" ? { [startAnsicht]: true } : {}),
  }));
  const [lokal, setLokal] = useState<Record<string, boolean>>({});
  /** Zugeklappte Fach-Ordner, Schlüssel „ordner:fachId“ (am Anfang sind alle offen) */
  const [fachZu, setFachZu] = useState<Record<string, boolean>>({});
  const [bearbeiten, setBearbeiten] = useState<Aufgabe | null>(null);
  const [neuPlanen, setNeuPlanen] = useState<Aufgabe | null>(null);
  const [teilenId, setTeilenId] = useState<string | null>(null);
  const [alsVorlage, setAlsVorlage] = useState<Aufgabe | null>(null);
  const [vorlagenOffen, setVorlagenOffen] = useState<"verwalten" | "anlegen" | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ablage = useAblegenNachHaken(true);
  const alleAufgaben = useMemo(() => aufgabenAusZeilen({ todos, deadlines, pruefungen, noten }), [todos, deadlines, pruefungen, noten]);
  const ausblenden = useLoeschen(alleAufgaben.map(aufgabeSchluessel));

  const aufgaben = useMemo(
    () =>
      // FEA-140: Gelöschtes verschwindet sofort, auch während andere Löschungen noch laufen
      ohneAusgeblendete(alleAufgaben, ausblenden.ausgeblendet, aufgabeSchluessel).map((a) => {
        const s = aufgabeSchluessel(a);
        return s in lokal ? { ...a, erledigt: lokal[s], erledigtAm: lokal[s] ? a.erledigtAm ?? new Date().toISOString() : null } : a;
      }),
    [alleAufgaben, lokal, ausblenden.ausgeblendet],
  );
  const fokusMinuten = useMemo(() => fokusMinutenJeAufgabe(fokusSitzungen, todos, deadlines), [fokusSitzungen, todos, deadlines]);
  const fachReihenfolge = useMemo(() => faecher.map((f) => f.id), [faecher]);
  const ordner = ordnerInhalt(aufgaben, jetzt, fachReihenfolge);
  const heuteDran = useMemo(() => elternHeuteDran(aufgaben, jetzt), [aufgaben, jetzt]);
  const sichtbar = (a: Aufgabe) => !ablage.weg.has(`${a.quelle}-${a.id}`);
  const fachVon = (id: string | null) => faecher.find((f) => f.id === id);

  function abhaken(a: Aufgabe, zeile: Element | null) {
    if (a.quelle === "pruefung") return;
    const neu = !a.erledigt;
    const schluessel = `${a.quelle}-${a.id}`;
    if (neu) {
      ablage.abgehakt(zeile, {
        schluessel,
        titel: a.titel,
        meta: [fachVon(a.fachId)?.name, ART_NAMEN[a.art]].filter(Boolean).join(", "),
        wiederOeffnen: () => abhaken({ ...a, erledigt: true }, null),
      });
    } else ablage.geoeffnet(schluessel);
    setLokal((alt) => ({ ...alt, [aufgabeSchluessel(a)]: neu }));
    startTransition(async () => {
      try {
        await (a.quelle === "todo" ? toggleTodoErledigt(a.id, neu) : toggleDeadlineErledigt(a.id, neu));
        router.refresh();
      } catch {
        setLokal((alt) => ({ ...alt, [aufgabeSchluessel(a)]: a.erledigt }));
        setFehler("Abhaken hat nicht geklappt.");
      }
    });
  }

  async function loeschen(a: Aufgabe, bestaetigt = false) {
    if (!bestaetigt && !(await rueckfrage({ titel: `${ART_NAMEN[a.art]} löschen?`, text: `„${a.titel}“ wird endgültig gelöscht.`, ja: "Löschen", gefahr: true }))) return;
    // Ohne startTransition: sonst zeigt React erst etwas, wenn alle laufenden Löschungen fertig sind (FEA-140)
    try {
      await ausblenden.loeschen(aufgabeSchluessel(a), () =>
        a.quelle === "todo" ? deleteTodo(a.id) : a.quelle === "deadline" ? deleteDeadline(a.id) : deletePruefung(a.id),
      );
    } catch {
      meldung("Löschen hat nicht geklappt.", "fehler", () => loeschen(a, true));
    }
  }

  const zeile = (a: Aufgabe) => (
    <AufgabeZeile
      key={aufgabeSchluessel(a)}
      aufgabe={a}
      fach={fachVon(a.fachId)}
      fokusMin={fokusMinuten.get(`${a.quelle}:${a.id}`) ?? 0}
      grund={istOffen(a) ? dringlichkeitGrund(a, jetzt, heuteDran) : []}
      jetzt={jetzt}
      userId={userId}
      eigeneDeadline={a.quelle === "deadline" && deadlines.find((d) => d.id === a.id)?.user_id === userId}
      todos={todos}
      deadlines={deadlines}
      teilenOffen={teilenId === aufgabeSchluessel(a)}
      onTeilen={(offen) => setTeilenId(offen ? aufgabeSchluessel(a) : null)}
      onAbhaken={abhaken}
      onBearbeiten={setBearbeiten}
      onNeuPlanen={setNeuPlanen}
      onAlsVorlage={setAlsVorlage}
      onLoeschen={(x) => void loeschen(x)}
    />
  );

  function umschalten(art: OrdnerArt) {
    const neu = !offen[art];
    setOffen((alt) => ({ ...alt, [art]: neu }));
  }

  // Aus der Glocke (?ansicht=inbox): zum Ordner springen
  useEffect(() => {
    if (startAnsicht) document.getElementById(`aufgaben-ordner-${startAnsicht}`)?.scrollIntoView({ block: "start" });
  }, [startAnsicht]);

  // Die Inbox ist beim Öffnen der Seite aufgeklappt: Erinnerung gilt als gelesen, der Punkt an „Aufgaben“ verschwindet
  useEffect(() => {
    if (!inboxErinnerung) return;
    void inboxErinnerungenGelesen().then(() => router.refresh(), () => undefined);
  }, [inboxErinnerung, router]);


  const ordnerZahl = (art: OrdnerArt) => ordner[art].reduce((n, g) => n + g.aufgaben.filter(sichtbar).length, 0);
  return (
    <div className="aufgaben-ansichten">
      {fehler && (
        <p className="formular-fehler" role="alert">
          {fehler}
        </p>
      )}
      <p className="sr-only" role="status">
        {hinweis}
      </p>

      <div className="aufgaben-liste-kopf">
        <h2 className="abschnitt-titel">Aufgaben</h2>
        <div className="aufgaben-werkzeuge">
          <button type="button" className="knopf leise klein" onClick={() => setVorlagenOffen("anlegen")}>
            Aus Vorlage
          </button>
          <button type="button" className="icon-knopf" aria-label="Vorlagen verwalten" title="Vorlagen verwalten" onClick={() => setVorlagenOffen("verwalten")}>
            <Icon name="einstellungen" />
          </button>
        </div>
      </div>

      {aufgaben.length === 0 ? (
        <Zustand art="leer" region ebene={3} titel="Noch keine Aufgaben." aktion={<ErfassenKnopf modus="SONSTIGE">Aufgabe erfassen</ErfassenKnopf>}>
          Neue Aufgaben, Abgaben und Prüfungen erfasst du mit Strg+O. Die dringendste steht dann oben in ihrem Ordner.
        </Zustand>
      ) : (
        ORDNER.map(({ art, name }) => {
          const zahl = ordnerZahl(art);
          const istOffenOrdner = offen[art];
          const nachFach = art === "aufgaben" || art === "erledigt";
          return (
            <section key={art} id={`aufgaben-ordner-${art}`} className={`aufgaben-ordner ordner-${art}${zahl === 0 ? " leer" : ""}`}>
              <h3 className="aufgaben-ordner-titel">
                <button type="button" className="aufgaben-ordner-kopf" aria-expanded={istOffenOrdner} onClick={() => umschalten(art)}>
                  <span className="aufgaben-ordner-pfeil" aria-hidden="true">
                    <Icon name="runter" />
                  </span>
                  <span>{name}</span>
                  <span className="zahl aufgaben-ordner-zahl">{zahl}</span>
                  {art === "inbox" && inboxErinnerung && zahl > 0 && <span className="haupt-notch-punkt" role="img" aria-label="neue Erinnerung" />}
                </button>
              </h3>
              {istOffenOrdner &&
                (zahl === 0 ? (
                  <p className="aufgaben-leer">{LEER[art]}</p>
                ) : (
                  <>
                    {art === "inbox" && <p className="aufgaben-hinweis">{inboxText(zahl)}. Mit Fach und „Fertig bis“ verlassen sie die Inbox.</p>}
                    {ordner[art].map((g) => {
                      const liste = g.aufgaben.filter(sichtbar);
                      if (liste.length === 0) return null;
                      const fach = fachVon(g.fachId);
                      if (!nachFach) {
                        return (
                          <div key={g.fachId ?? "ohne"} className="aufgaben-gruppe">
                            <ul className="entry-list">{liste.map(zeile)}</ul>
                          </div>
                        );
                      }
                      // Fach-Ordner im Ordner (Rückmeldung 11.12.): aufklappbar, mit Fachfarbe und Anzahl
                      const schluessel = `${art}:${g.fachId ?? "ohne"}`;
                      const fachOffen = !fachZu[schluessel];
                      return (
                        <div key={g.fachId ?? "ohne"} className="aufgaben-gruppe aufgaben-fach-ordner">
                          <h4 className="aufgaben-gruppe-titel">
                            <button
                              type="button"
                              className="aufgaben-ordner-kopf aufgaben-fach-kopf"
                              aria-expanded={fachOffen}
                              onClick={() => setFachZu((alt) => ({ ...alt, [schluessel]: fachOffen }))}
                            >
                              <span className="aufgaben-ordner-pfeil" aria-hidden="true">
                                <Icon name="runter" />
                              </span>
                              {fach && <span className="fach-quadrat" style={{ "--c": fachFarbe(fach.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />}
                              <span>{fach?.name ?? "Ohne Fach"}</span>
                              <span className="zahl aufgaben-ordner-zahl">{liste.length}</span>
                            </button>
                          </h4>
                          {fachOffen && <ul className="entry-list">{liste.map(zeile)}</ul>}
                        </div>
                      );
                    })}
                  </>
                ))}
            </section>
          );
        })
      )}

      {bearbeiten && (
        <AufgabeBearbeiten
          aufgabe={bearbeiten}
          faecher={faecher}
          onSchliessen={() => setBearbeiten(null)}
          onGespeichert={() => {
            setBearbeiten(null);
            router.refresh();
          }}
        />
      )}
      {alsVorlage && (
        <VorlageSpeichern
          start={vorlageAusAufgabe(alsVorlage, unteraufgabenTitel(alsVorlage, todos, deadlines))}
          onSchliessen={() => setAlsVorlage(null)}
          onGespeichert={() => {
            setHinweis(`„${alsVorlage.titel}“ ist als Vorlage gespeichert.`);
            setAlsVorlage(null);
          }}
        />
      )}
      {vorlagenOffen === "verwalten" && <VorlagenVerwalten onSchliessen={() => setVorlagenOffen(null)} />}
      {vorlagenOffen === "anlegen" && (
        <AusVorlage
          faecher={faecher}
          onSchliessen={() => setVorlagenOffen(null)}
          onAngelegt={() => {
            setVorlagenOffen(null);
            setHinweis("Aufgabe aus Vorlage angelegt.");
            router.refresh();
          }}
        />
      )}
      {neuPlanen && (
        <NeuPlanen
          aufgabe={neuPlanen}
          onSchliessen={() => setNeuPlanen(null)}
          onGespeichert={() => {
            setNeuPlanen(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/** Titel der direkten Unteraufgaben, damit „Als Vorlage speichern“ sie mitnimmt. */
function unteraufgabenTitel(a: Aufgabe, todos: Tables<"todo">[], deadlines: Tables<"deadline">[]): string[] {
  if (a.quelle === "todo") return [...todos.filter((t) => t.parent_id === a.id).map((t) => t.titel), ...deadlines.filter((d) => d.todo_id === a.id).map((d) => d.titel)];
  if (a.quelle === "deadline") return deadlines.filter((d) => d.parent_deadline_id === a.id).map((d) => d.titel);
  return deadlines.filter((d) => d.pruefung_id === a.id).map((d) => d.titel);
}

function AufgabeZeile({
  aufgabe: a,
  fach,
  fokusMin,
  grund,
  jetzt,
  userId,
  eigeneDeadline,
  todos,
  deadlines,
  teilenOffen,
  onTeilen,
  onAbhaken,
  onBearbeiten,
  onNeuPlanen,
  onAlsVorlage,
  onLoeschen,
}: {
  aufgabe: Aufgabe;
  fach: FachOption | undefined;
  fokusMin: number;
  /** Warum die Aufgabe oben steht (höchstens zwei Gründe) */
  grund: string[];
  jetzt: Date;
  userId: string;
  eigeneDeadline: boolean;
  todos: Tables<"todo">[];
  deadlines: Tables<"deadline">[];
  teilenOffen: boolean;
  onTeilen: (offen: boolean) => void;
  onAbhaken: (a: Aufgabe, zeile: Element | null) => void;
  onBearbeiten: (a: Aufgabe) => void;
  onNeuPlanen: (a: Aufgabe) => void;
  onAlsVorlage: (a: Aufgabe) => void;
  onLoeschen: (a: Aufgabe) => void;
}) {
  const { oeffne } = useAufgabenDetail();
  const router = useRouter();
  const fortschritt = fortschrittProzent(a.unteraufgaben);
  const abgelaufen = zeitraumAbgelaufen(a, jetzt);
  const wichtigkeit = WICHTIGKEIT_TEXT[a.wichtigkeit];
  const meta = [
    fach?.name,
    wichtigkeit,
    a.fertigBis ? absolutesDatum(a.fertigBis) : null,
    a.selbstBis && !a.erledigt ? `selbst bis ${absolutesDatum(a.selbstBis)}` : null,
    a.raum,
    zeitVergleichText(a.zeitschaetzungMin, fokusMin),
  ].filter(Boolean);

  const punkte: MenuePunkt[] = [
    ...(a.quelle === "deadline" && eigeneDeadline ? [{ label: "Teilen", icon: "gruppe", onClick: () => onTeilen(true) } satisfies MenuePunkt] : []),
    ...(a.erledigt ? [] : [{ label: "Fokus starten", icon: "fokus", onClick: () => router.push(`/work-station?aufgabe=${a.quelle}:${a.id}`) } satisfies MenuePunkt]),
    { label: "Bearbeiten", icon: "stift", onClick: () => onBearbeiten(a) },
    ...(a.quelle === "todo" ? [{ label: "Unterpunkt hinzufügen", icon: "aufzaehlung", onClick: () => unteraufgabeAnlegen("punkt", a.id) } satisfies MenuePunkt] : []),
    { label: a.art === "PRUEFUNG" ? "Thema hinzufügen" : "Unteraufgabe mit Datum", icon: "termine", onClick: () => unteraufgabeAnlegen("frist", a.id) },
    { label: "Als Vorlage speichern", icon: "kopieren", onClick: () => onAlsVorlage(a) },
    { label: "Löschen", icon: "loeschen", gefahr: true, onClick: () => onLoeschen(a) },
  ];

  return (
    <li
      id={`aufgabe-${a.quelle}-${a.id}`}
      className={`entry-row entry-row-mit-unteraufgaben aufgabe-zeile${a.erledigt ? " entry-erledigt" : ""}${a.art !== "AUFGABE" && !a.istUnteraufgabe ? ` aufgabe-${a.art.toLowerCase()}` : ""}`}
    >
      <div className="entry-row-main">
        {a.quelle === "pruefung" ? (
          <span className="aufgabe-ohne-haken" aria-hidden="true" />
        ) : (
          <input type="checkbox" checked={a.erledigt} onChange={(e) => onAbhaken(a, e.currentTarget.closest("li"))} aria-label={`„${a.titel}“ erledigt`} />
        )}
        <div className="entry-info">
          <span className="aufgabe-titelzeile">
            {fach && <span className="fach-quadrat" style={{ "--c": fachFarbe(fach.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />}
            <button type="button" className="entry-title entry-title-link" onClick={() => oeffne(a.quelle, a.id)}>
              {a.titel}
            </button>
            {a.art !== "AUFGABE" && <span className={`aufgabe-art ${a.art === "PRUEFUNG" ? "pruefung" : a.istUnteraufgabe ? "" : "abgabe"}`}>{ART_NAMEN[a.art]}</span>}
          </span>
          {meta.length > 0 && <span className="entry-meta">{meta.join(", ")}</span>}
          {grund.length > 0 && (
            <span className="aufgabe-grund">
              <b>Warum oben:</b> {grund.join(", ")}
            </span>
          )}
          {fortschritt !== null && (
            <span className="aufgabe-fortschritt" role="img" aria-label={`${a.unteraufgaben.erledigt} von ${a.unteraufgaben.gesamt} Unteraufgaben erledigt`}>
              <span className="aufgabe-fortschritt-spur">
                <i style={{ "--wert": fortschritt / 100 } as CSSProperties} />
              </span>
              <span className="aufgabe-fortschritt-text">
                {a.unteraufgaben.erledigt} von {a.unteraufgaben.gesamt}
              </span>
            </span>
          )}
        </div>
        {abgelaufen && (
          <button type="button" className="knopf neben klein" onClick={() => onNeuPlanen(a)}>
            Neu planen
          </button>
        )}
        {!a.erledigt && a.fertigBis && <Countdown iso={a.fertigBis} jetzt={jetzt} />}
        <div className="entry-actions">
          <DreiPunkteMenue label={`Aktionen für „${a.titel}“`} punkte={punkte} />
        </div>
      </div>
      {teilenOffen && <DeadlineTeilen deadlineId={a.id} onSchliessen={() => onTeilen(false)} />}
      {!a.erledigt && (
        <div className="entry-row-unteraufgaben">
          {a.quelle === "todo" && <TodoUnterpunkte parentId={a.id} fachId={a.fachId} initial={todos.filter((x) => x.parent_id === a.id)} />}
          <Unteraufgaben
            parentTyp={a.quelle}
            parentId={a.id}
            initial={deadlines.filter((d) => (a.quelle === "todo" ? d.todo_id : a.quelle === "pruefung" ? d.pruefung_id : d.parent_deadline_id) === a.id)}
            userId={userId}
          />
        </div>
      )}
    </li>
  );
}

function Countdown({ iso, jetzt }: { iso: string; jetzt: Date }) {
  const { wert, einheit, ueberfaellig } = restzeitGross(iso, jetzt.getTime());
  const bald = restMillisekunden(iso, jetzt.getTime()) < 24 * 60 * 60 * 1000;
  return (
    <div className={`entry-countdown${ueberfaellig ? " entry-countdown-dringend" : bald ? " entry-countdown-bald" : ""}`}>
      <span className="entry-countdown-wert">{wert}</span>
      <span className="entry-countdown-einheit">
        {einheit} {ueberfaellig ? "überfällig" : "übrig"}
      </span>
    </div>
  );
}
