"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { track } from "@/lib/analytics";
import { AnalyticsNutzer } from "@/components/analytics-nutzer";
import { NoteManager } from "@/components/note-manager";
import { NotenNachFach } from "@/components/noten-nach-fach";
import { NotenAnnahmen } from "@/components/noten-annahmen";
import { useNeueIds } from "@/components/bewegung/neue-ids";
import { KalenderButton } from "@/components/kalender-button";
import { FachMenue } from "@/components/fach-menue";
import { HeuteView } from "@/components/heute-view";
import { TermineZeitband } from "@/components/termine-zeitband";
import { StundenplanManager } from "@/components/stundenplan-manager";
import { AufgabenSemester, HeuteGeschafft } from "@/components/aufgaben-ablage";
import type { SemesterTermine } from "@/lib/semester";
import { AufgabenAnsichten } from "@/components/aufgaben/aufgaben-ansichten";
import { FachUebersicht } from "@/components/aufgaben/fach-uebersicht";
import {
  NotenKopf,
  NotenRechner,
} from "@/components/rechner-section";
import { Zustand } from "@/components/zustand";
import { gesamtnote } from "@/lib/noten";
import { FortschrittSeite } from "@/components/fortschritt-views";
import { LernstandPruefungen } from "@/components/lernstand-pruefungen";
import { SegmentedCard } from "@/components/segmented-card";
import { ErfassenKnopf, HauptErfassenKnopf } from "@/components/erfassen-knopf";
import type { Speiseplan } from "@/lib/mensa";
import { DetailAnsicht } from "@/components/detail-ansicht";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import type { DetailZielTyp } from "@/app/aufgaben-detail/actions";
import type { Tables } from "@/lib/supabase/types";
import { BEREICHE, type Bereich } from "@/lib/dashboard-bereiche";
import type { BuehneDaten } from "@/components/hub/hub-tisch";
import { HubTisch, type TischDaten } from "@/components/hub/hub-tisch";
import { HauptNotch } from "@/components/haupt-notch";
import { Bereichskopf } from "@/components/hubs/bereichskopf";
import { kopfAufgaben, kopfFortschritt, kopfNoten, kopfTermine, minutenDieseWoche } from "@/lib/bereichskopf";
import type { FaelligeKarten, ThemaStand } from "@/components/hub/hub-daten";
import { darstellungLesen } from "@/lib/personalisierung";
import type { ErfassungMitEintrag } from "@/lib/anwesenheit";

type Fach = Tables<"fach">;
type Deadline = Tables<"deadline">;
type Todo = Tables<"todo">;
type Note = Tables<"note">;
type Pruefung = Tables<"pruefung">;
type Eintrag = Tables<"stundenplan_eintrag">;
type LernSession = Tables<"lern_session">;
type Settings = Tables<"settings">;

export function DashboardContent({
  faecher,
  deadlines,
  todos,
  notes,
  pruefungen,
  stundenplanEintraege,
  ausnahmen = [],
  planBloecke = [],
  anwesenheit = [],
  anwesenheitAb,
  vorlesungEnde = null,
  pruefungEnde = null,
  semesterTermine = null,
  ortZusatz = null,
  ectsJeFach,
  lernSessions,
  settings,
  username,
  userId,
  kalender,
  karten,
  serverJetzt,
  bereich: bereichStart = "uebersicht",
  mensa = null,
  semester = null,
  dateien = [],
  themen = [],
  kartenStand = [],
  inboxErinnerungen = [],
}: {
  faecher: Fach[];
  deadlines: Deadline[];
  todos: Todo[];
  notes: Note[];
  pruefungen: Pruefung[];
  stundenplanEintraege: Eintrag[];
  /** Einzeltage mit abweichendem Ort oder Besonderheit (FEA-130) */
  ausnahmen?: Tables<"stundenplan_ausnahme">[];
  /** FEA-139: Plan-Blöcke ab heute */
  planBloecke?: Tables<"plan_block">[];
  /** FEA-163: erfasste Anwesenheit pro Termin und Zählbeginn (JJJJ-MM-TT) */
  anwesenheit?: ErfassungMitEintrag[];
  anwesenheitAb?: string;
  /** FEA-163 Paket 9: Semestergrenzen für die Prüfungsphase und Zusatz für die Kartensuche */
  vorlesungEnde?: string | null;
  pruefungEnde?: string | null;
  semesterTermine?: SemesterTermine | null;
  ortZusatz?: string | null;
  /** ECTS je Fach, auch archivierter Fächer, für die Gesamtnote */
  ectsJeFach: Record<string, number | null>;
  lernSessions: LernSession[];
  settings: Settings;
  username: string;
  userId: string;
  kalender: { konfiguriert: boolean; verbunden: boolean; probleme: string[] };
  /** heute fällige Karteikarten, für die Übersicht */
  karten: FaelligeKarten;
  /** Zeitpunkt der Anfrage auf dem Server (ISO), für den ersten Stand der Uhr im Hub */
  serverJetzt: string;
  /** Übersicht oder ein einzelner Bereich als eigene Seite (Kontextspalte) */
  bereich?: Bereich;
  /** Speiseplan der gewählten Mensa (nur Übersicht) */
  mensa?: Speiseplan | null;
  /** Kurzinfo zum Semester für „Diese Woche“ */
  semester?: string | null;
  /** zuletzt geänderte Dateien (Szene „Zuletzt geöffnet“ der Hub-Bühne) */
  dateien?: BuehneDaten["dateien"];
  /** Wissensstand pro Thema (Klausurphase im Hub) */
  themen?: ThemaStand[];
  /** Lernstand der Karten je Fach (Prüfungen im Hub) */
  kartenStand?: TischDaten["kartenStand"];
  /** Ungelesene Inbox-Erinnerungen (Paket 6): Punkt an „Aufgaben“ */
  inboxErinnerungen?: string[];
}) {
  const searchParams = useSearchParams();
  const fachId = searchParams.get("fachId");
  const detailParam = searchParams.get("detail");
  const { schliesse: schliesseDetail } = useAufgabenDetail();
  const [detailZielTypRoh, detailZielId] = detailParam ? detailParam.split(":") : [null, null];
  const detailZielTyp: DetailZielTyp | null =
    detailZielTypRoh === "todo" || detailZielTypRoh === "deadline" || detailZielTypRoh === "pruefung"
      ? detailZielTypRoh
      : null;

  useEffect(() => {
    track("dashboard_geoeffnet");
  }, []);

  const gefilterteDeadlines = fachId ? deadlines.filter((d) => d.fach_id === fachId) : deadlines;
  const gefilterteTodos = fachId ? todos.filter((t) => t.fach_id === fachId) : todos;
  const gefiltertePruefungen = fachId ? pruefungen.filter((p) => p.fach_id === fachId) : pruefungen;
  const gefilterteStundenplan = fachId
    ? stundenplanEintraege.filter((e) => e.fach_id === fachId)
    : stundenplanEintraege;

  // Manager kopieren ihre Props in lokalen State; bei frischen Serverdaten neu aufbauen.
  const [datenStand, setDatenStand] = useState({ deadlines, todos, pruefungen, notes, stundenplanEintraege, version: 0 });
  if (
    datenStand.deadlines !== deadlines ||
    datenStand.todos !== todos ||
    datenStand.pruefungen !== pruefungen ||
    datenStand.notes !== notes ||
    datenStand.stundenplanEintraege !== stundenplanEintraege
  ) {
    setDatenStand({ deadlines, todos, pruefungen, notes, stundenplanEintraege, version: datenStand.version + 1 });
  }

  const filterKey = `${fachId ?? "alle"}-${datenStand.version}`;
  const neueNoten = useNeueIds(notes);



  const terminKarte = (klasse: string) => (
        <SegmentedCard
          title="Termine"
          titelVerstecken
          startSchmal="heute"
          className={klasse}
          aktion={
            <KalenderButton
              konfiguriert={kalender.konfiguriert}
              verbunden={kalender.verbunden}
              probleme={kalender.probleme}
            />
          }
          key={searchParams.get("vorlesung") ? "direkte-vorlesung" : "termine"}
          startSegment={searchParams.get("vorlesung") ? "plan" : undefined}
          segments={[
            {
              key: "woche",
              label: "Woche",
              content: (
                <TermineZeitband
                  stundenplan={gefilterteStundenplan}
                  deadlines={gefilterteDeadlines}
                  pruefungen={gefiltertePruefungen}
                  todos={todos}
                  faecher={faecher}
                  serverJetzt={serverJetzt}
                  ausnahmen={ausnahmen}
                  anwesenheit={anwesenheit}
                  anwesenheitAb={anwesenheitAb}
                  vorlesungEnde={vorlesungEnde}
                  pruefungEnde={pruefungEnde}
                  ortZusatz={ortZusatz}
                  planBloecke={planBloecke}
                />
              ),
            },
            {
              key: "heute",
              label: "Heute",
              content: (
                <HeuteView
                  stundenplanEintraege={stundenplanEintraege}
                  deadlines={deadlines}
                  todos={todos}
                  pruefungen={pruefungen}
                  faecher={faecher}
                  ausnahmen={ausnahmen}
                />
              ),
            },
            {
              key: "plan",
              label: "Stundenplan",
              content: (
                <StundenplanManager
                  key={`stundenplan-${filterKey}`}
                  initialEintraege={gefilterteStundenplan}
                  deadlines={gefilterteDeadlines}
                  pruefungen={gefiltertePruefungen}
                  faecher={faecher}
                  kalenderVerbunden={kalender.verbunden}
                  embedded
                  ausnahmen={ausnahmen}
                  standardOrt={settings.standard_ort}
                  anwesenheit={anwesenheit}
                  anwesenheitAb={anwesenheitAb}
                />
              ),
            },
          ]}
        />
  );

  // Design B3: keine Karte, drei Abschnitte mit Trennlinien. Neu anlegen über „Schnell erfassen“ im Seitenkopf.
  const fachUebersichtBlock = () => {
    const f = fachId ? faecher.find((x) => x.id === fachId) : undefined;
    return f ? (
      <FachUebersicht fachId={f.id} fachName={f.name} deadlines={deadlines} todos={todos} pruefungen={pruefungen} noten={notes} serverJetzt={serverJetzt} />
    ) : null;
  };

  const aufgabenKarte = (klasse: string) => (
        <div className={`aufgaben-seite ${klasse}`}>
          {fachUebersichtBlock()}
          <AufgabenSemester
            jetzt={new Date(serverJetzt)}
            termine={semesterTermine}
            faecher={faecher}
            eintraege={[
              ...gefilterteDeadlines
                .filter((d) => !d.erledigt && d.typ === "ABGABE" && !d.todo_id && !d.pruefung_id && !d.parent_deadline_id)
                .map((d) => ({ quelle: "deadline" as const, id: d.id, art: "ABGABE" as const, titel: d.titel, fachId: d.fach_id, termin: d.faellig_am, raum: null })),
              ...gefiltertePruefungen
                .filter((x) => x.status === "ANSTEHEND")
                .map((x) => ({ quelle: "pruefung" as const, id: x.id, art: "PRUEFUNG" as const, titel: x.titel, fachId: x.fach_id, termin: x.datum, raum: x.raum })),
            ]}
          />
          <AufgabenAnsichten
            key={`aufgaben-${fachId ?? "alle"}-${searchParams.get("ansicht") ?? ""}`}
            startAnsicht={searchParams.get("ansicht")}
            inboxErinnerung={inboxErinnerungen.length > 0}
            fokusSitzungen={lernSessions}
            deadlines={gefilterteDeadlines}
            todos={gefilterteTodos}
            pruefungen={gefiltertePruefungen}
            noten={notes}
            faecher={faecher}
            userId={userId}
            serverJetzt={serverJetzt}
          />
          <HeuteGeschafft />
        </div>
  );

  // Design B3, Noten: Schnitt groß, darunter Noten, Schnitt pro Fach und Rechner als Abschnitte (kein Segment, keine Karte)
  const gefilterteNotes = fachId ? notes.filter((n) => n.fach_id === fachId) : notes;
  // Gesamtnote wie an der Uni: Module nach ECTS, Teilnoten nach Anteil, abgeschnitten (lib/noten.ts)
  const ectsVon = (id: string) => ectsJeFach[id] ?? null;
  const gesamt = gesamtnote(notes, ectsVon);
  const gefiltertGesamt = fachId ? gesamtnote(gefilterteNotes, ectsVon) : gesamt;
  const mitNote = new Set(notes.filter((n) => n.wert !== null).map((n) => n.fach_id));
  const offeneEctsListe = faecher.filter((f) => !mitNote.has(f.id) && (f.ects ?? 0) > 0).map((f) => f.ects as number);
  const offeneEcts = { naechstes: offeneEctsListe[0] ?? null, summe: offeneEctsListe.reduce((a, b) => a + b, 0) };
  const filterFach = fachId ? faecher.find((f) => f.id === fachId) : undefined;
  const notenBlock = (klasse: string) =>
    notes.length === 0 ? (
      <div className={klasse}>
        <Zustand
          art="leer"
          icon="noten"
          titel="Noch keine Noten."
          aktion={<ErfassenKnopf modus="NOTE">Note erfassen</ErfassenKnopf>}
        >
          Trag deine Noten ein und bei den Fächern die ECTS. Dann siehst du hier deine Gesamtnote, die Modulnoten und was du für dein Ziel brauchst.
        </Zustand>
      </div>
    ) : (
      <div className={`noten-seite ${klasse}`}>
        {fachUebersichtBlock()}
        {gefilterteNotes.length > 0 && (
          <NotenKopf
            gesamt={gefiltertGesamt}
            fachName={filterFach?.name}
            fachNamen={(id) => faecher.find((f) => f.id === id)?.name ?? "ein archiviertes Fach"}
            pruefungen={gefiltertePruefungen}
          />
        )}
        {!fachId && (
          <NotenAnnahmen
            key={notes.filter((n) => n.wert === null).map((n) => n.id).join()}
            noten={notes.map((n) => ({ id: n.id, fach_id: n.fach_id, wert: n.wert, gewicht: n.gewicht }))}
            offen={notes.filter((n) => n.wert === null && faecher.some((f) => f.id === n.fach_id)).map((n) => ({ id: n.id, titel: n.titel, fachId: n.fach_id, datum: n.datum }))}
            faecher={faecher}
            ectsVon={ectsVon}
            modulNote={(id) => gesamt.module.find((m) => m.fachId === id)?.note ?? null}
            gesamt={gesamt.wert}
          />
        )}
        <section aria-labelledby="abschnitt-noten">
          <h2 id="abschnitt-noten" className="abschnitt-titel">
            Noten
          </h2>
          {/* Mit gewähltem Fach steht die Modulnote schon im Kopf: dann nur die Teilnoten */}
          {fachId ? (
            <NoteManager
              key={`noten-${filterKey}`}
              initialNotes={gefilterteNotes}
              neuIds={neueNoten}
              faecher={faecher}
              embedded
              versteckeErstellen
              fachAusblenden
            />
          ) : (
            <NotenNachFach noten={notes} faecher={faecher} gesamt={gesamt} neuIds={neueNoten} schluessel={filterKey} />
          )}
        </section>
        {!fachId && <NotenRechner key={`${gesamt.wert}-${offeneEcts.summe}`} gesamt={gesamt} offeneEcts={offeneEcts} />}
      </div>
    );

  // Die Notch wechselt den Bereich ohne Server-Aufruf (nur die Adresse ändert sich): Bereich aus der Adresse lesen
  const pfad = usePathname();
  const bereich: Bereich = BEREICHE.find((b) => b.href === pfad)?.bereich ?? bereichStart;
  const info = BEREICHE.find((b) => b.bereich === bereich) ?? BEREICHE[0];
  // Kopf wie im Hub: eine Zahl und ein Satz, was in diesem Bereich gerade zählt
  const kopfJetzt = new Date(serverJetzt);
  const kopf =
    bereich === "termine"
      ? kopfTermine({ stundenplan: stundenplanEintraege, deadlines, pruefungen, fachName: (id) => faecher.find((f) => f.id === id)?.name ?? null }, kopfJetzt)
      : bereich === "aufgaben"
        ? kopfAufgaben({ deadlines, todos, pruefungen }, kopfJetzt)
        : bereich === "noten"
          ? kopfNoten(fachId ? (gefiltertGesamt.module[0]?.note ?? null) : gesamt.wert, gefilterteNotes.filter((n) => n.wert !== null).length)
          : bereich === "fortschritt"
            ? kopfFortschritt(minutenDieseWoche(lernSessions, kopfJetzt))
            : { zahl: null, einheit: "", lage: null };

  // Hauptknopf passend zur Seite (Aufgabe 4, A4)
  const hauptAktion =
    bereich === "termine" ? (
      <HauptErfassenKnopf modus="TERMIN">Termin</HauptErfassenKnopf>
    ) : bereich === "aufgaben" ? (
      <HauptErfassenKnopf modus="SONSTIGE">Aufgabe</HauptErfassenKnopf>
    ) : bereich === "noten" ? (
      <HauptErfassenKnopf modus="NOTE">Note</HauptErfassenKnopf>
    ) : undefined;

  return (
    <>
      <AnalyticsNutzer userId={userId} username={username} />
      {/* Bereiche des Zentralen Hubs als Notch oben (statt Kontextspalte) */}
      <HauptNotch aktiv={bereich} hinweis={inboxErinnerungen.length ? { aufgaben: "Aufgaben warten in der Inbox" } : undefined} />

      {bereich === "uebersicht" ? (
        <div key="uebersicht" className="bereich-ein">
          <HubTisch
            d={{
              name: username,
              noten: notes,
              faecher,
              deadlines,
              todos,
              pruefungen,
              stundenplan: stundenplanEintraege,
              ausnahmen,
              planBloecke,
              lernSessions,
              streak: settings.streak_count,
              karten,
              themen,
              darstellung: darstellungLesen(settings.darstellung),
              serverJetzt,
              mensa,
              mensaGewaehlt: Boolean(settings.mensa_id),
              semester,
              notenschnitt: gesamt.wert,
              dateien,
              kartenStand,
            }}
          />
        </div>
      ) : (
        <div key={bereich} className="hubseite bereich-ein">
          <Bereichskopf
            titel={info.name}
            untertitel={info.untertitel}
            {...kopf}
            aktionen={
              bereich === "termine" || bereich === "aufgaben" || bereich === "noten" ? (
                <>
                  {hauptAktion}
                  <FachMenue faecher={faecher} />
                </>
              ) : (
                hauptAktion
              )
            }
          />

          {bereich === "termine" && <div className="dashboard-grid">{terminKarte("span-12")}</div>}
          {bereich === "aufgaben" && <div className="dashboard-grid">{aufgabenKarte("span-12")}</div>}
          {bereich === "noten" && <div className="dashboard-grid">{notenBlock("span-12")}</div>}
          {bereich === "fortschritt" && (
            <div className="dashboard-grid">
              <div className="span-12">
                <FortschrittSeite
                  lernSessions={lernSessions}
                  faecher={faecher}
                  settings={settings}
                  lernstand={<LernstandPruefungen pruefungen={pruefungen} faecher={faecher} karten={karten} kartenStand={kartenStand} serverJetzt={serverJetzt} />}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {detailZielTyp && detailZielId && (
        <DetailAnsicht zielTyp={detailZielTyp} zielId={detailZielId} onClose={schliesseDetail} />
      )}
    </>
  );
}
