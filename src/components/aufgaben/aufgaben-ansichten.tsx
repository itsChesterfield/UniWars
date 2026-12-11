"use client";

import { useMemo, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { toggleTodoErledigt, deleteTodo } from "@/app/todo/actions";
import { toggleDeadlineErledigt, deleteDeadline } from "@/app/deadline/actions";
import { deletePruefung } from "@/app/pruefung/actions";
import { fokusMinutenJeAufgabe, zeitVergleichText, type FokusSitzung } from "@/lib/fokus-zeit";
import { ART_NAMEN, aufgabeSchluessel, fortschrittProzent, type Aufgabe } from "@/lib/aufgabe";
import { zeitraumAbgelaufen } from "@/lib/aufgabe-regeln";
import { ANSICHTEN, BLOCK_HOECHSTENS, aufgabenAusZeilen, ansichtInhalt, ansichtZahlen, blockAbgabenPruefungen, type Ansicht } from "@/lib/aufgaben-liste";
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
import { AufgabeBearbeiten, NeuPlanen } from "@/components/aufgaben/aufgabe-dialoge";
import { inboxErinnerungenGelesen } from "@/app/benachrichtigung/actions";
import { inboxText } from "@/lib/erinnerungen";
import { AusVorlage, VorlageSpeichern, VorlagenVerwalten } from "@/components/aufgaben/vorlagen";
import { Icon } from "@/components/nav-icon";
import { vorlageAusAufgabe } from "@/lib/vorlage";

const WICHTIGKEIT_TEXT = { HOCH: "wichtig", MITTEL: null, NIEDRIG: "unwichtig" } as const;

const LEER: Record<Ansicht, { titel: string; text: string }> = {
  dringlichkeit: { titel: "Nichts Offenes.", text: "Neue Aufgaben erfasst du mit Strg+O, die dringendste steht dann oben." },
  fach: { titel: "Nichts Offenes.", text: "Offene Aufgaben stehen hier nach Fach sortiert." },
  inbox: { titel: "Die Inbox ist leer.", text: "Aufgaben ohne Fach oder Bearbeitungszeitraum landen hier, bis du sie einplanst." },
  ueberfaellig: { titel: "Nichts überfällig.", text: "Was mehr als zwei Tage über der Deadline liegt, sammelt sich hier." },
  erledigt: { titel: "Diese Woche noch nichts erledigt.", text: "Abgehaktes erscheint hier bis Sonntag, ab Montag beginnt die Woche neu." },
};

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
  const [ansicht, setAnsicht] = useState<Ansicht>(() => ANSICHTEN.find((x) => x.ansicht === startAnsicht)?.ansicht ?? "dringlichkeit");
  const [erinnerungOffen, setErinnerungOffen] = useState(inboxErinnerung);
  const [alleImBlock, setAlleImBlock] = useState(false);
  const [lokal, setLokal] = useState<Record<string, boolean>>({});
  const [bearbeiten, setBearbeiten] = useState<Aufgabe | null>(null);
  const [neuPlanen, setNeuPlanen] = useState<Aufgabe | null>(null);
  const [teilenId, setTeilenId] = useState<string | null>(null);
  const [alsVorlage, setAlsVorlage] = useState<Aufgabe | null>(null);
  const [vorlagenOffen, setVorlagenOffen] = useState<"verwalten" | "anlegen" | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const ablage = useAblegenNachHaken(true);

  const aufgaben = useMemo(
    () =>
      aufgabenAusZeilen({ todos, deadlines, pruefungen, noten }).map((a) => {
        const s = aufgabeSchluessel(a);
        return s in lokal ? { ...a, erledigt: lokal[s], erledigtAm: lokal[s] ? a.erledigtAm ?? new Date().toISOString() : null } : a;
      }),
    [todos, deadlines, pruefungen, noten, lokal],
  );
  const fokusMinuten = useMemo(() => fokusMinutenJeAufgabe(fokusSitzungen, todos, deadlines), [fokusSitzungen, todos, deadlines]);
  const fachReihenfolge = useMemo(() => faecher.map((f) => f.id), [faecher]);
  const block = blockAbgabenPruefungen(aufgaben, jetzt);
  const gruppen = ansichtInhalt(ansicht, aufgaben, jetzt, fachReihenfolge);
  const zahlen = ansichtZahlen(aufgaben, jetzt);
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

  async function loeschen(a: Aufgabe) {
    if (!(await rueckfrage({ titel: `${ART_NAMEN[a.art]} löschen?`, text: `„${a.titel}“ wird endgültig gelöscht.`, ja: "Löschen", gefahr: true }))) return;
    startTransition(async () => {
      try {
        if (a.quelle === "todo") await deleteTodo(a.id);
        else if (a.quelle === "deadline") await deleteDeadline(a.id);
        else await deletePruefung(a.id);
        router.refresh();
      } catch {
        setFehler("Löschen hat nicht geklappt.");
      }
    });
  }

  const zeile = (a: Aufgabe) => (
    <AufgabeZeile
      key={aufgabeSchluessel(a)}
      aufgabe={a}
      fach={fachVon(a.fachId)}
      fokusMin={fokusMinuten.get(`${a.quelle}:${a.id}`) ?? 0}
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

  function ansichtWaehlen(neu: Ansicht) {
    setAnsicht(neu);
    if (neu === "inbox") inboxGelesen();
  }

  // Inbox offen: Erinnerung gelesen (einmal), danach verschwindet der Punkt an „Aufgaben“
  function inboxGelesen() {
    if (!erinnerungOffen) return;
    setErinnerungOffen(false);
    startTransition(async () => {
      try {
        await inboxErinnerungenGelesen();
        router.refresh();
      } catch {
        // Punkt bleibt; beim nächsten Öffnen der Inbox neuer Versuch
        setErinnerungOffen(true);
      }
    });
  }

  const blockSichtbar = block.filter(sichtbar);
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

      <section className="aufgaben-block" aria-labelledby="aufgaben-block-titel">
        <h2 id="aufgaben-block-titel" className="abschnitt-titel">
          Abgaben und Prüfungen
        </h2>
        {blockSichtbar.length === 0 ? (
          <p className="aufgaben-leer">In den nächsten 14 Tagen steht keine Abgabe und keine Prüfung an.</p>
        ) : (
          <>
            <ul className="entry-list">{(alleImBlock ? blockSichtbar : blockSichtbar.slice(0, BLOCK_HOECHSTENS)).map(zeile)}</ul>
            {blockSichtbar.length > BLOCK_HOECHSTENS && (
              <button type="button" className="knopf leise klein" onClick={() => setAlleImBlock((x) => !x)} aria-expanded={alleImBlock}>
                {alleImBlock ? "Weniger anzeigen" : `Alle ${blockSichtbar.length} anzeigen`}
              </button>
            )}
          </>
        )}
      </section>

      <section className="aufgaben-liste" aria-labelledby="aufgaben-liste-titel">
        <div className="aufgaben-liste-kopf">
          <h2 id="aufgaben-liste-titel" className="sr-only">
            Aufgaben
          </h2>
          <div className="segment aufgaben-umschalter" role="group" aria-label="Ansicht wählen">
            {ANSICHTEN.map((x) => (
              <button key={x.ansicht} type="button" aria-pressed={ansicht === x.ansicht} onClick={() => ansichtWaehlen(x.ansicht)}>
                {x.name}
                {(x.ansicht === "inbox" || x.ansicht === "ueberfaellig") && zahlen[x.ansicht] > 0 && <span className="zahl"> {zahlen[x.ansicht]}</span>}
              </button>
            ))}
          </div>
          <div className="aufgaben-werkzeuge">
            <button type="button" className="knopf leise klein" onClick={() => setVorlagenOffen("anlegen")}>
              Aus Vorlage
            </button>
            <button type="button" className="icon-knopf" aria-label="Vorlagen verwalten" title="Vorlagen verwalten" onClick={() => setVorlagenOffen("verwalten")}>
              <Icon name="einstellungen" />
            </button>
          </div>
        </div>

        {ansicht === "inbox" && zahlen.inbox > 0 && (
          <p className="aufgaben-hinweis">{inboxText(zahlen.inbox)}. Mit Fach und Bearbeitungszeitraum verlassen sie die Inbox.</p>
        )}
        {gruppen.every((g) => g.aufgaben.filter(sichtbar).length === 0) ? (
          <Zustand art="leer" region ebene={3} titel={LEER[ansicht].titel} aktion={ansicht === "dringlichkeit" ? <ErfassenKnopf modus="SONSTIGE">Aufgabe erfassen</ErfassenKnopf> : undefined}>
            {LEER[ansicht].text}
          </Zustand>
        ) : (
          gruppen.map((g) => {
            const liste = g.aufgaben.filter(sichtbar);
            if (liste.length === 0) return null;
            const gruppiert = ansicht === "fach" || ansicht === "erledigt";
            const fach = fachVon(g.fachId);
            return (
              <div key={g.fachId ?? "ohne"} className="aufgaben-gruppe">
                {gruppiert && (
                  <h3 className="aufgaben-gruppe-titel">
                    {fach && <span className="fach-quadrat" style={{ "--c": fachFarbe(fach.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />}
                    {fach?.name ?? "Ohne Fach"}
                  </h3>
                )}
                <ul className="entry-list">{liste.map(zeile)}</ul>
              </div>
            );
          })
        )}
      </section>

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
    { label: a.art === "PRUEFUNG" ? "Thema hinzufügen" : "Unteraufgabe mit Frist", icon: "termine", onClick: () => unteraufgabeAnlegen("frist", a.id) },
    { label: "Als Vorlage speichern", icon: "kopieren", onClick: () => onAlsVorlage(a) },
    { label: "Löschen", icon: "loeschen", gefahr: true, onClick: () => onLoeschen(a) },
  ];

  return (
    <li
      id={`aufgabe-${a.quelle}-${a.id}`}
      className={`entry-row entry-row-mit-unteraufgaben aufgabe-zeile${a.erledigt ? " entry-erledigt" : ""}${a.art !== "AUFGABE" ? ` aufgabe-${a.art.toLowerCase()}` : ""}`}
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
