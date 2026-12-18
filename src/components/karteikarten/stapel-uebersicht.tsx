"use client";

import { fachFarbe } from "@/lib/fach-farben";
import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { stapelAnlegen, stapelBearbeiten, stapelLoeschen, type Stapel } from "@/app/(hubs)/karteikarten/actions";
import { FachMenue } from "@/components/fach-menue";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { StapelDialog } from "@/components/karteikarten/stapel-dialog";
import { Icon } from "@/components/nav-icon";
import { Zustand } from "@/components/zustand";
import type { FachOption } from "@/lib/fach-option";
import { fehlerMelden, track } from "@/lib/analytics";
import { Bereichskopf } from "@/components/hubs/bereichskopf";
import { inDenPapierkorb } from "@/components/rueckfrage";
import { kartenLage } from "@/lib/bereichskopf";
import { nachFachGruppieren } from "@/lib/fach-gruppen";
import { meldung } from "@/components/meldung";
import { useLoeschen } from "@/lib/hubs/use-loeschen";
import { ohneAusgeblendete } from "@/lib/loeschen";
import { Himmel, type QuizZeiten } from "@/components/karteikarten/himmel";
import { Sortierleiste } from "@/components/karteikarten/sortierleiste";
import type { QuizKachel } from "@/components/quiz/quiz-bereich";
import { useBrowserWert, browserWertSchreiben } from "@/lib/browser-wert";
import { sortieren, sortierungLesen, sortierungText, type Sortierung } from "@/lib/karteikarten/sortierung";
import type { SternKarte } from "@/lib/karteikarten/sternbild";

export type StapelKachel = Stapel & { anzahl: number; faellig: number };

export type KartenVorschlag = { stapelId: string; gruende: string[] };

const farbe = (f: FachOption | null) => ({ "--c": fachFarbe(f?.farbe) ?? "var(--text-3)" }) as CSSProperties;
const karten = (n: number) => `${n} ${n === 1 ? "Karte" : "Karten"}`;

const SORT_SCHLUESSEL = "universe-kk-sortierung";

export function StapelUebersicht({
  stapel: alleStapel,
  faecher,
  vorschlaege = [],
  kartenJeStapel = {},
  quizze = [],
  quizZeiten = {},
  kiVerfuegbar = false,
}: {
  stapel: StapelKachel[];
  faecher: FachOption[];
  /** Was sich jetzt zu lernen lohnt (fällig, Prüfung, Vorlesung) */
  vorschlaege?: KartenVorschlag[];
  /** Lernstand je Karte für die Sternbilder (nur im dunklen Design zu sehen) */
  kartenJeStapel?: Record<string, SternKarte[]>;
  quizze?: QuizKachel[];
  quizZeiten?: QuizZeiten;
  kiVerfuegbar?: boolean;
}) {
  const router = useRouter();
  const ausblenden = useLoeschen(alleStapel.map((s) => s.id));
  // FEA-140: Gelöschte Stapel verschwinden sofort
  const stapel = useMemo(() => ohneAusgeblendete(alleStapel, ausblenden.ausgeblendet, (s) => s.id), [alleStapel, ausblenden.ausgeblendet]);
  const fachFilter = useSearchParams().get("fachId");
  const [dialog, setDialog] = useState<{ modus: "neu"; fachId?: string | null } | { modus: "bearbeiten"; stapel: StapelKachel } | null>(null);
  const sortierung = sortierungLesen(useBrowserWert(SORT_SCHLUESSEL, "faellig:ab"));
  const sortierungSetzen = (s: Sortierung) => {
    browserWertSchreiben(SORT_SCHLUESSEL, sortierungText(s));
    track("kk_sortiert", { art: s.art, auf: s.auf });
  };

  const sichtbar = stapel.filter((s) => !fachFilter || s.fach_id === fachFilter);
  // Der Kopf zählt, was gerade zu sehen ist: mit gewähltem Fach nur dessen Karten
  const faellig = sichtbar.reduce((n, s) => n + s.faellig, 0);
  const mitFaelligen = sichtbar.filter((s) => s.faellig > 0).length;

  async function loeschen(s: StapelKachel, bestaetigt = false) {
    const hinweis = s.anzahl > 0 ? ` mit ${karten(s.anzahl)}` : "";
    if (!bestaetigt && !(await inDenPapierkorb(`Der Stapel „${s.name}“${hinweis}`))) return;
    try {
      await ausblenden.loeschen(s.id, () => stapelLoeschen(s.id));
      track("kk_stapel_geloescht", { karten: s.anzahl });
    } catch (err) {
      fehlerMelden(err, { ort: "kk_stapel_loeschen" });
      meldung("Löschen hat nicht geklappt.", "fehler", () => loeschen(s, true));
    }
  }

  const neu = (klasse: string, text: string) => (
    <button type="button" className={`knopf ${klasse}`} onClick={() => setDialog({ modus: "neu" })}>
      <Icon name="plus" groesse={16} />
      {text}
    </button>
  );

  const rang = (id: string) => {
    const i = fachFilter ? -1 : vorschlaege.findIndex((v) => v.stapelId === id);
    return i < 0 ? vorschlaege.length : i;
  };

  return (
    <>
      <Bereichskopf
        titel="Karteikarten"
        zahl={stapel.length ? faellig : undefined}
        einheit={faellig === 1 ? "Karte fällig heute" : "Karten fällig heute"}
        lage={sichtbar.length ? kartenLage(sichtbar) : null}
        untertitel={
          faellig > 0
            ? `Aus ${mitFaelligen} ${mitFaelligen === 1 ? "Stapel" : "Stapeln"}. Fällige Karten kommen automatisch wieder.`
            : "Lernen mit Wiederholung: Fällige Karten kommen automatisch wieder."
        }
        aktionen={
          stapel.length > 0 ? (
            <>
              {faellig > 0 ? (
                <>
                  <Link href={fachFilter ? `/karteikarten/lernen?fachId=${fachFilter}` : "/karteikarten/lernen"} className="knopf haupt">
                    Runde starten
                  </Link>
                </>
              ) : (
                neu("haupt", "Neuer Stapel")
              )}
              <FachMenue faecher={faecher} />
            </>
          ) : undefined
        }
      />

      {stapel.length > 0 && (
        <Sortierleiste
          wert={sortierung}
          onWahl={sortierungSetzen}
          mitSegment={stapel.length + quizze.length > 1}
          rechts={faellig > 0 ? neu("leise klein", "Neuer Stapel") : undefined}
        />
      )}

      {/* Dunkles Design: der Himmel; helles Design: die Liste (Aufgabe 15, Didi 2.12.) */}
      {stapel.length + quizze.length > 0 && (
        <div className="kk-nur-dunkel kk-himmel-rahmen">
          <Himmel
            stapel={stapel}
            kartenJeStapel={kartenJeStapel}
            quizze={quizze}
            quizZeiten={quizZeiten}
            faecher={faecher}
            vorschlaege={vorschlaege}
            sortierung={sortierung}
            fachFilter={fachFilter}
            kiVerfuegbar={kiVerfuegbar}
            neuerStapel={(fachId) => setDialog({ modus: "neu", fachId })}
            bearbeiten={(st) => setDialog({ modus: "bearbeiten", stapel: st })}
            loeschen={(st) => void loeschen(st)}
          />
        </div>
      )}

      <section className={`kk-abschnitt${stapel.length + quizze.length > 0 ? " kk-nur-hell" : ""}`} aria-labelledby="kk-stapel">
        <div className="abschnitt-kopf">
          <h2 id="kk-stapel" className="abschnitt-titel">
            Stapel
          </h2>
          {sichtbar.length > 0 && <span className="abschnitt-info">{sichtbar.length}</span>}
        </div>
        {stapel.length === 0 ? (
          <Zustand art="leer" icon="karteikarten" titel="Noch keine Stapel." region ebene={3} aktion={neu("neben klein", "Stapel anlegen")}>
            Leg einen Stapel pro Thema an, zum Beispiel „Mathe 1, Definitionen“. Fällige Karten kommen dann automatisch wieder.
          </Zustand>
        ) : sichtbar.length === 0 ? (
          <Zustand art="leer" icon="karteikarten" titel="In diesem Fach gibt es noch keinen Stapel." region ebene={3} aktion={neu("neben klein", "Stapel anlegen")} />
        ) : (
          <StapelListe
            stapel={sichtbar}
            faecher={faecher}
            gruppiert={!fachFilter}
            rang={rang}
            sortierung={sortierung}
            vorschlagVon={(id) => (fachFilter ? undefined : vorschlaege.find((v) => v.stapelId === id))}
            bearbeiten={(st) => setDialog({ modus: "bearbeiten", stapel: st })}
            loeschen={(st) => void loeschen(st)}
          />
        )}
      </section>

      {dialog?.modus === "neu" && (
        <StapelDialog
          titel="Neuer Stapel"
          knopf="Anlegen"
          faecher={faecher}
          startFachId={dialog.fachId !== undefined ? dialog.fachId : fachFilter}
          onSchliessen={() => setDialog(null)}
          onSpeichern={async (name, fachId) => {
            const neu = await stapelAnlegen(name, fachId);
            track("kk_stapel_angelegt", { mit_fach: Boolean(fachId) });
            router.push(`/karteikarten/${neu.id}`);
          }}
        />
      )}
      {dialog?.modus === "bearbeiten" && (
        <StapelDialog
          titel="Stapel bearbeiten"
          knopf="Speichern"
          faecher={faecher}
          startName={dialog.stapel.name}
          startFachId={dialog.stapel.fach_id}
          onSchliessen={() => setDialog(null)}
          onSpeichern={async (name, fachId) => {
            await stapelBearbeiten(dialog.stapel.id, name, fachId);
            setDialog(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

/**
 * Stapel nach Fach gruppiert: Fächer mit den meisten fälligen Karten zuerst, „Ohne Fach“ zuletzt.
 * In jedem Fach steht der vorgeschlagene Stapel oben, mit seinem Grund (Aufgabe 4, B3).
 * Mit gewähltem Fach eine einfache Liste, das Fach steht dann schon auf dem Fach-Knopf.
 */
function StapelListe({
  stapel,
  faecher,
  gruppiert,
  rang,
  sortierung,
  vorschlagVon,
  bearbeiten,
  loeschen,
}: {
  stapel: StapelKachel[];
  faecher: FachOption[];
  gruppiert: boolean;
  rang: (id: string) => number;
  sortierung: Sortierung;
  vorschlagVon: (id: string) => KartenVorschlag | undefined;
  bearbeiten: (s: StapelKachel) => void;
  loeschen: (s: StapelKachel) => void;
}) {
  // „Fällig zuerst“: der Vorschlag mit Grund steht oben; sonst die gewählte Sortierung (Aufgabe 15)
  const sortiert =
    sortierung.art === "faellig" && !sortierung.auf
      ? [...stapel].sort((a, b) => rang(a.id) - rang(b.id) || b.faellig - a.faellig || a.name.localeCompare(b.name, "de"))
      : sortieren(
          stapel.map((s) => ({ ...s, groesse: s.anzahl })),
          sortierung,
        );
  const faelligIn = (liste: StapelKachel[]) => liste.reduce((n, s) => n + s.faellig, 0);

  const zeilen = (liste: StapelKachel[]) => (
    <ul className="entry-list">
      {liste.map((s) => {
        const vorschlag = vorschlagVon(s.id);
        return (
          <li key={s.id} className="entry-row fach-zeile">
            <div className="entry-info">
              <Link href={`/karteikarten/${s.id}`} className="entry-title kk-name">
                {s.name}
              </Link>
              <span className="entry-meta">{vorschlag ? vorschlag.gruende.join(", ") : karten(s.anzahl)}</span>
            </div>
            <span className={`kk-faellig${s.faellig > 0 ? " an" : ""}`}>
              <span className="zahl">{s.faellig}</span> fällig
            </span>
            <div className="entry-actions">
              {s.anzahl > 0 && (
                <Link
                  href={`/karteikarten/${s.id}/lernen`}
                  className="knopf neben klein"
                  onClick={() => vorschlag && track("kk_vorschlag_geoeffnet", { faellig: s.faellig, gruende: vorschlag.gruende.length })}
                >
                  Lernen
                </Link>
              )}
              <DreiPunkteMenue
                label={`Weitere Aktionen für ${s.name}`}
                punkte={[
                  { label: "Bearbeiten", onClick: () => bearbeiten(s) },
                  { label: "In den Papierkorb", onClick: () => loeschen(s), gefahr: true },
                ]}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );

  if (!gruppiert) return zeilen(sortiert);

  const gruppen = nachFachGruppieren(sortiert, (s) => s.fach_id, faecher).sort(
    (a, b) => Number(a.fach === null) - Number(b.fach === null) || faelligIn(b.eintraege) - faelligIn(a.eintraege),
  );

  return (
    <div className="fach-gruppen">
      {gruppen.map(({ fach, eintraege }) => {
        const id = `kk-fach-${fach?.id ?? "ohne"}`;
        const n = faelligIn(eintraege);
        return (
          <section key={id} className="fach-gruppe" aria-labelledby={id}>
            <div className="fach-gruppe-kopf">
              <i className="menue-farbe" style={farbe(fach)} aria-hidden />
              <div className="fach-gruppe-name">
                <h3 id={id}>{fach?.name ?? "Ohne Fach"}</h3>
                <span className="abschnitt-info">{n > 0 ? `${n} fällig` : `${eintraege.length} Stapel`}</span>
              </div>
            </div>
            {zeilen(eintraege)}
          </section>
        );
      })}
    </div>
  );
}
