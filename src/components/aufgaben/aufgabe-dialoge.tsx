"use client";

import { useEffect, useRef, useState } from "react";
import { aufgabeSpeichern, zeitraumSetzen } from "@/app/aufgabe/actions";
import { ART_NAMEN, type Aufgabe, type Wichtigkeit } from "@/lib/aufgabe";
import type { FachOption } from "@/lib/fach-option";
import { berlinDatum } from "@/lib/zeit";
import { istAlteRegel, regelText, WIEDERHOLUNG_OPTIONEN } from "@/lib/wiederholung";
import { GEWICHTUNG_FEHLER, gewichtungLesen } from "@/lib/gewichtung";

/** ISO-Zeitpunkt als Wert für ein Feld vom Typ datetime-local (Ortszeit des Browsers). */
function alsLokal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
}

function alsIso(lokal: string): string | null {
  if (!lokal) return null;
  const d = new Date(lokal);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function useModal(onSchliessen: () => void, laeuft: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const onCancel = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!laeuft) onSchliessen();
  };
  return { ref, onCancel };
}

/** Alle Felder einer Aufgabe bearbeiten: Titel, Fach, Termine, Bearbeitungszeitraum, Zeitschätzung, Wichtigkeit. */
export function AufgabeBearbeiten({
  aufgabe,
  faecher,
  onGespeichert,
  onSchliessen,
}: {
  aufgabe: Aufgabe;
  faecher: FachOption[];
  onGespeichert: () => void;
  onSchliessen: () => void;
}) {
  const [titel, setTitel] = useState(aufgabe.titel);
  const [fachId, setFachId] = useState(aufgabe.fachId ?? "");
  const [fertigBis, setFertigBis] = useState(alsLokal(aufgabe.fertigBis));
  const [selbstBis, setSelbstBis] = useState(alsLokal(aufgabe.selbstBis));
  const [von, setVon] = useState(aufgabe.bearbeitungVon ?? "");
  const [bis, setBis] = useState(aufgabe.bearbeitungBis ?? "");
  const [stunden, setStunden] = useState(aufgabe.zeitschaetzungMin ? String(Math.round((aufgabe.zeitschaetzungMin / 60) * 100) / 100).replace(".", ",") : "");
  const [wichtigkeit, setWichtigkeit] = useState<Wichtigkeit>(aufgabe.wichtigkeit);
  const [regel, setRegel] = useState(aufgabe.wiederholRegel ?? "");
  const [gewichtung, setGewichtung] = useState(aufgabe.gewichtung !== null ? String(aufgabe.gewichtung).replace(".", ",") : "");
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const { ref, onCancel } = useModal(onSchliessen, laeuft);
  const terminPflicht = aufgabe.quelle !== "todo";
  const istPruefung = aufgabe.art === "PRUEFUNG";
  const istAbgabe = aufgabe.quelle === "deadline" && aufgabe.art === "ABGABE" && !aufgabe.istUnteraufgabe;
  const fachPflicht = istPruefung || istAbgabe;

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    const zahl = stunden.trim() ? Number(stunden.replace(",", ".")) : null;
    if (zahl !== null && (!Number.isFinite(zahl) || zahl <= 0)) {
      setFehler("Bitte gib die Zeitschätzung in Stunden an, z. B. 1,5.");
      return;
    }
    const prozent = istPruefung || istAbgabe ? gewichtungLesen(gewichtung) : undefined;
    if (prozent === "fehler") {
      setFehler(GEWICHTUNG_FEHLER);
      return;
    }
    setLaeuft(true);
    try {
      await aufgabeSpeichern(aufgabe.quelle, aufgabe.id, {
        titel,
        fachId: fachId || null,
        fertigBis: alsIso(fertigBis),
        selbstBis: alsIso(selbstBis),
        bearbeitungVon: von || null,
        bearbeitungBis: bis || null,
        zeitschaetzungMin: zahl === null ? null : Math.max(1, Math.round(zahl * 60)),
        wichtigkeit,
        wiederholRegel: istPruefung ? null : regel || null,
        gewichtung: prozent,
      });
      onGespeichert();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  return (
    <dialog ref={ref} className="formular-dialog aufgabe-dialog" aria-labelledby="aufgabe-dialog-titel" onCancel={onCancel}>
      <form onSubmit={absenden} className="crud-form">
        <h3 id="aufgabe-dialog-titel">{ART_NAMEN[aufgabe.art]} bearbeiten</h3>
        <fieldset disabled={laeuft} className="aufgabe-dialog-felder">
          <label htmlFor="aufgabe-titel">Titel</label>
          <input id="aufgabe-titel" value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={200} required autoFocus />

          <label htmlFor="aufgabe-fach">Fach{fachPflicht ? "" : " (optional)"}</label>
          <select id="aufgabe-fach" value={fachId} onChange={(e) => setFachId(e.target.value)} required={fachPflicht}>
            {!fachPflicht && <option value="">Ohne Fach</option>}
            {faecher.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <div className="aufgabe-dialog-paar">
            <div>
              <label htmlFor="aufgabe-fertig">{istPruefung ? "Termin" : terminPflicht ? "Fertig bis" : "Fertig bis (optional)"}</label>
              <input id="aufgabe-fertig" type="datetime-local" value={fertigBis} onChange={(e) => setFertigBis(e.target.value)} required={terminPflicht} />
            </div>
            <div>
              <label htmlFor="aufgabe-selbst">Selbst erledigt bis (optional)</label>
              <input id="aufgabe-selbst" type="datetime-local" value={selbstBis} onChange={(e) => setSelbstBis(e.target.value)} />
            </div>
          </div>
          {aufgabe.art === "AUFGABE" && !aufgabe.istUnteraufgabe && <p className="aufgabe-dialog-hinweis">Mit Fach und „Fertig bis“ verlässt die Aufgabe die Inbox.</p>}

          <div className="aufgabe-dialog-paar">
            <div>
              <label htmlFor="aufgabe-von">{istPruefung ? "Lernen ab" : "Bearbeiten ab"}</label>
              <input id="aufgabe-von" type="date" value={von} onChange={(e) => setVon(e.target.value)} />
            </div>
            <div>
              <label htmlFor="aufgabe-bis">{istPruefung ? "Lernen bis" : "Bearbeiten bis"}</label>
              <input id="aufgabe-bis" type="date" value={bis} min={von || undefined} onChange={(e) => setBis(e.target.value)} />
            </div>
          </div>

          <div className="aufgabe-dialog-paar">
            <div>
              <label htmlFor="aufgabe-zeit">Zeitschätzung in Stunden (optional)</label>
              <input id="aufgabe-zeit" inputMode="decimal" value={stunden} onChange={(e) => setStunden(e.target.value)} placeholder="z. B. 2,5" />
            </div>
            <div>
              <label htmlFor="aufgabe-wichtigkeit">Wichtigkeit</label>
              <select id="aufgabe-wichtigkeit" value={wichtigkeit} onChange={(e) => setWichtigkeit(e.target.value as Wichtigkeit)}>
                <option value="HOCH">Hoch</option>
                <option value="MITTEL">Mittel</option>
                <option value="NIEDRIG">Niedrig</option>
              </select>
            </div>
          </div>

          {(istPruefung || istAbgabe) && (
            <>
              <label htmlFor="aufgabe-gewichtung">Gewichtung für die Note in % (optional)</label>
              <input id="aufgabe-gewichtung" inputMode="decimal" value={gewichtung} onChange={(e) => setGewichtung(e.target.value)} placeholder="z. B. 40" aria-describedby="aufgabe-gewichtung-hinweis" />
              <p id="aufgabe-gewichtung-hinweis" className="aufgabe-dialog-hinweis">
                {istAbgabe ? "Mit Gewichtung steht die Abgabe unter Noten als ausstehend. Leer oder 0 heißt: zählt nicht zur Note." : "Die Note der Prüfung steht unter Noten als ausstehend, bis sie eingetragen ist."}
              </p>
            </>
          )}

          {!istPruefung && (
            <>
              <label htmlFor="aufgabe-wiederholung">Wiederholung</label>
              <select id="aufgabe-wiederholung" value={regel} onChange={(e) => setRegel(e.target.value)}>
                {istAlteRegel(aufgabe.wiederholRegel) && <option value={aufgabe.wiederholRegel ?? ""}>{regelText(aufgabe.wiederholRegel)}, schon angelegt</option>}
                {WIEDERHOLUNG_OPTIONEN.map((o) => (
                  <option key={o.wert} value={o.wert}>
                    {o.name}
                  </option>
                ))}
              </select>
              {regel && !istAlteRegel(regel) && <p className="aufgabe-dialog-hinweis">Ist sie erledigt, kommt die nächste mit allen Daten um denselben Abstand verschoben.</p>}
            </>
          )}
        </fieldset>
        {fehler && (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        )}
        <div className="crud-form-actions">
          <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft}>
            Speichern
          </button>
          <button type="button" className="knopf leise" onClick={onSchliessen} disabled={laeuft}>
            Abbrechen
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** „Neu planen“: neuer Bearbeitungszeitraum, Vorschlag ab heute mit derselben Länge wie vorher. */
export function NeuPlanen({ aufgabe, onGespeichert, onSchliessen }: { aufgabe: Aufgabe; onGespeichert: () => void; onSchliessen: () => void }) {
  const heute = berlinDatum();
  const laenge =
    aufgabe.bearbeitungVon && aufgabe.bearbeitungBis
      ? Math.max(0, Math.round((Date.parse(aufgabe.bearbeitungBis) - Date.parse(aufgabe.bearbeitungVon)) / 86_400_000))
      : 2;
  const vorschlagBis = new Date(Date.parse(`${heute}T12:00:00Z`) + laenge * 86_400_000).toISOString().slice(0, 10);
  const [von, setVon] = useState(heute);
  const [bis, setBis] = useState(vorschlagBis);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const { ref, onCancel } = useModal(onSchliessen, laeuft);

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    setLaeuft(true);
    try {
      await zeitraumSetzen(aufgabe.quelle, aufgabe.id, von, bis);
      onGespeichert();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  return (
    <dialog ref={ref} className="formular-dialog aufgabe-dialog" aria-labelledby="neu-planen-titel" onCancel={onCancel}>
      <form onSubmit={absenden} className="crud-form">
        <h3 id="neu-planen-titel">„{aufgabe.titel}“ neu planen</h3>
        <fieldset disabled={laeuft} className="aufgabe-dialog-felder">
          <div className="aufgabe-dialog-paar">
            <div>
              <label htmlFor="neu-planen-von">Bearbeiten ab</label>
              <input id="neu-planen-von" type="date" value={von} onChange={(e) => setVon(e.target.value)} required autoFocus />
            </div>
            <div>
              <label htmlFor="neu-planen-bis">Bearbeiten bis</label>
              <input id="neu-planen-bis" type="date" value={bis} min={von} onChange={(e) => setBis(e.target.value)} required />
            </div>
          </div>
        </fieldset>
        {fehler && (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        )}
        <div className="crud-form-actions">
          <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft}>
            Zeitraum setzen
          </button>
          <button type="button" className="knopf leise" onClick={onSchliessen} disabled={laeuft}>
            Abbrechen
          </button>
        </div>
      </form>
    </dialog>
  );
}
