"use client";

import { useEffect, useRef, useState } from "react";
import { ausVorlageAnlegen, vorlageAendern, vorlageAnlegen, vorlageLoeschen, vorlagenLaden } from "@/app/aufgabe/vorlage-actions";
import { ART_NAMEN, type AufgabeArt } from "@/lib/aufgabe";
import type { FachOption } from "@/lib/fach-option";
import type { Vorlage, VorlageEingabe } from "@/lib/vorlage";
import { rueckfrage } from "@/components/rueckfrage";
import { Icon } from "@/components/nav-icon";
import { DatumFeld } from "@/components/datum-feld";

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

function stundenText(min: number | null) {
  return min ? String(Math.round((min / 60) * 100) / 100).replace(".", ",") : "";
}

function stundenLesen(text: string): number | null | "fehler" {
  if (!text.trim()) return null;
  const zahl = Number(text.replace(",", "."));
  return Number.isFinite(zahl) && zahl > 0 ? Math.max(1, Math.round(zahl * 60)) : "fehler";
}

/** Felder einer Vorlage; gemeinsam für „Als Vorlage speichern“ und „Vorlagen verwalten“. */
function VorlageFelder({ start, idPrefix, laeuft, onAbsenden, onAbbrechen, knopf }: {
  start: VorlageEingabe;
  idPrefix: string;
  laeuft: boolean;
  onAbsenden: (e: VorlageEingabe) => void;
  onAbbrechen: () => void;
  knopf: string;
}) {
  const [name, setName] = useState(start.name);
  const [titel, setTitel] = useState(start.titel);
  const [art, setArt] = useState<AufgabeArt>(start.art);
  const [stunden, setStunden] = useState(stundenText(start.zeitschaetzungMin));
  const [unter, setUnter] = useState(start.unteraufgaben.join("\n"));
  const [fehler, setFehler] = useState<string | null>(null);

  function absenden(e: React.FormEvent) {
    e.preventDefault();
    const minuten = stundenLesen(stunden);
    if (minuten === "fehler") {
      setFehler("Bitte gib die Zeitschätzung in Stunden an, z. B. 1,5.");
      return;
    }
    setFehler(null);
    onAbsenden({ name, titel, art, zeitschaetzungMin: minuten, unteraufgaben: unter.split("\n") });
  }

  return (
    <form onSubmit={absenden} className="crud-form">
      <fieldset disabled={laeuft} className="aufgabe-dialog-felder">
        <div className="aufgabe-dialog-paar">
          <div>
            <label htmlFor={`${idPrefix}-name`}>Name der Vorlage</label>
            <input id={`${idPrefix}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-art`}>Art</label>
            <select id={`${idPrefix}-art`} value={art} onChange={(e) => setArt(e.target.value as AufgabeArt)}>
              <option value="AUFGABE">{ART_NAMEN.AUFGABE}</option>
              <option value="ABGABE">{ART_NAMEN.ABGABE}</option>
              <option value="PRUEFUNG">{ART_NAMEN.PRUEFUNG}</option>
            </select>
          </div>
        </div>
        <label htmlFor={`${idPrefix}-titel`}>Titel der Aufgabe</label>
        <input id={`${idPrefix}-titel`} value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={200} required />
        <label htmlFor={`${idPrefix}-zeit`}>Zeitschätzung in Stunden (optional)</label>
        <input id={`${idPrefix}-zeit`} inputMode="decimal" value={stunden} onChange={(e) => setStunden(e.target.value)} placeholder="z. B. 2,5" />
        <label htmlFor={`${idPrefix}-unter`}>Unteraufgaben, eine pro Zeile (optional)</label>
        <textarea id={`${idPrefix}-unter`} rows={4} value={unter} onChange={(e) => setUnter(e.target.value)} />
        <p className="aufgabe-dialog-hinweis">Ein Datum speichert die Vorlage nicht, das wählst du beim Anlegen.</p>
      </fieldset>
      {fehler && (
        <p className="formular-fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="crud-form-actions">
        <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft}>
          {knopf}
        </button>
        <button type="button" className="knopf leise" onClick={onAbbrechen} disabled={laeuft}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}

/** „Als Vorlage speichern“ aus dem Menü einer Aufgabe. */
export function VorlageSpeichern({ start, onSchliessen, onGespeichert }: { start: VorlageEingabe; onSchliessen: () => void; onGespeichert: () => void }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const { ref, onCancel } = useModal(onSchliessen, laeuft);

  async function speichern(e: VorlageEingabe) {
    setLaeuft(true);
    setFehler(null);
    try {
      await vorlageAnlegen(e);
      onGespeichert();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  return (
    <dialog ref={ref} className="formular-dialog aufgabe-dialog" aria-labelledby="vorlage-speichern-titel" onCancel={onCancel}>
      <h3 id="vorlage-speichern-titel">Als Vorlage speichern</h3>
      {fehler && (
        <p className="formular-fehler" role="alert">
          {fehler}
        </p>
      )}
      <VorlageFelder start={start} idPrefix="vorlage-neu" laeuft={laeuft} onAbsenden={(x) => void speichern(x)} onAbbrechen={onSchliessen} knopf="Vorlage speichern" />
    </dialog>
  );
}

const LEERE_VORLAGE: VorlageEingabe = { name: "", titel: "", art: "AUFGABE", zeitschaetzungMin: null, unteraufgaben: [] };

/** Zahnrad auf der Aufgabenseite: Vorlagen ansehen, ändern, löschen, neu anlegen. */
export function VorlagenVerwalten({ onSchliessen }: { onSchliessen: () => void }) {
  const [vorlagen, setVorlagen] = useState<Vorlage[] | null>(null);
  const [bearbeiten, setBearbeiten] = useState<Vorlage | "neu" | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const { ref, onCancel } = useModal(onSchliessen, laeuft);

  useEffect(() => {
    vorlagenLaden()
      .then(setVorlagen)
      .catch(() => setFehler("Vorlagen konnten nicht geladen werden."));
  }, []);

  async function speichern(e: VorlageEingabe) {
    setLaeuft(true);
    setFehler(null);
    try {
      const v = bearbeiten === "neu" || !bearbeiten ? await vorlageAnlegen(e) : await vorlageAendern(bearbeiten.id, e);
      setVorlagen((alt) => [...(alt ?? []).filter((x) => x.id !== v.id), v].sort((a, b) => a.name.localeCompare(b.name, "de")));
      setBearbeiten(null);
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Speichern hat nicht geklappt.");
    }
    setLaeuft(false);
  }

  async function loeschen(v: Vorlage) {
    if (!(await rueckfrage({ titel: "Vorlage löschen?", text: `„${v.name}“ wird gelöscht. Angelegte Aufgaben bleiben.`, ja: "Löschen", gefahr: true }))) return;
    setLaeuft(true);
    try {
      await vorlageLoeschen(v.id);
      setVorlagen((alt) => (alt ?? []).filter((x) => x.id !== v.id));
    } catch {
      setFehler("Löschen hat nicht geklappt.");
    }
    setLaeuft(false);
  }

  return (
    <dialog ref={ref} className="formular-dialog aufgabe-dialog" aria-labelledby="vorlagen-titel" onCancel={onCancel}>
      <h3 id="vorlagen-titel">{bearbeiten === "neu" ? "Neue Vorlage" : bearbeiten ? "Vorlage bearbeiten" : "Vorlagen"}</h3>
      {fehler && (
        <p className="formular-fehler" role="alert">
          {fehler}
        </p>
      )}
      {bearbeiten ? (
        <VorlageFelder
          key={bearbeiten === "neu" ? "neu" : bearbeiten.id}
          start={bearbeiten === "neu" ? LEERE_VORLAGE : bearbeiten}
          idPrefix="vorlage-bearbeiten"
          laeuft={laeuft}
          onAbsenden={(x) => void speichern(x)}
          onAbbrechen={() => setBearbeiten(null)}
          knopf="Speichern"
        />
      ) : (
        <>
          {vorlagen === null && !fehler && <p className="aufgaben-leer">Lädt…</p>}
          {vorlagen?.length === 0 && (
            <p className="aufgaben-leer">Noch keine Vorlage. Speichere eine Aufgabe über ihr Menü als Vorlage oder lege hier eine an. In der Befehlspalette rufst du sie mit / und ihrem Namen auf.</p>
          )}
          {vorlagen && vorlagen.length > 0 && (
            <ul className="vorlagen-liste">
              {vorlagen.map((v) => (
                <li key={v.id}>
                  <div className="vorlage-text">
                    <span className="vorlage-name">{v.name}</span>
                    <span className="vorlage-meta">
                      {[ART_NAMEN[v.art], v.unteraufgaben.length ? `${v.unteraufgaben.length} Unteraufgaben` : null, v.zeitschaetzungMin ? `${stundenText(v.zeitschaetzungMin)} h` : null].filter(Boolean).join(", ")}
                    </span>
                  </div>
                  <button type="button" className="icon-knopf" aria-label={`„${v.name}“ bearbeiten`} title="Bearbeiten" onClick={() => setBearbeiten(v)} disabled={laeuft}>
                    <Icon name="stift" />
                  </button>
                  <button type="button" className="icon-knopf" aria-label={`„${v.name}“ löschen`} title="Löschen" onClick={() => void loeschen(v)} disabled={laeuft}>
                    <Icon name="loeschen" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="crud-form-actions">
            <button type="button" className="knopf haupt" onClick={() => setBearbeiten("neu")} disabled={laeuft}>
              Neue Vorlage
            </button>
            <button type="button" className="knopf leise" onClick={onSchliessen} disabled={laeuft}>
              Schließen
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/** „Aus Vorlage“: Vorlage wählen, Fach und Datum ergänzen, anlegen. */
export function AusVorlage({ faecher, start, onSchliessen, onAngelegt }: {
  faecher: FachOption[];
  start?: { vorlageId?: string; titel?: string; fachId?: string | null; faelligLokal?: string };
  onSchliessen: () => void;
  onAngelegt: () => void;
}) {
  const [vorlagen, setVorlagen] = useState<Vorlage[] | null>(null);
  const [vorlageId, setVorlageId] = useState(start?.vorlageId ?? "");
  const [titel, setTitel] = useState(start?.titel ?? "");
  const [fachId, setFachId] = useState(start?.fachId ?? "");
  const [faellig, setFaellig] = useState(start?.faelligLokal ?? "");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const { ref, onCancel } = useModal(onSchliessen, laeuft);

  useEffect(() => {
    vorlagenLaden()
      .then((liste) => {
        setVorlagen(liste);
        setVorlageId((alt) => alt || liste[0]?.id || "");
      })
      .catch(() => setFehler("Vorlagen konnten nicht geladen werden."));
  }, []);

  const vorlage = vorlagen?.find((v) => v.id === vorlageId);
  const datumPflicht = vorlage ? vorlage.art !== "AUFGABE" : false;
  const fachPflicht = vorlage?.art === "PRUEFUNG";

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (!vorlage) return;
    setLaeuft(true);
    setFehler(null);
    try {
      await ausVorlageAnlegen(vorlage.id, { titel: titel || null, fachId: fachId || null, faelligAm: faellig ? new Date(faellig).toISOString() : null });
      onAngelegt();
    } catch (err) {
      setFehler(err instanceof Error ? err.message : "Anlegen hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  return (
    <dialog ref={ref} className="formular-dialog aufgabe-dialog" aria-labelledby="aus-vorlage-titel" onCancel={onCancel}>
      <form onSubmit={absenden} className="crud-form">
        <h3 id="aus-vorlage-titel">Aus Vorlage anlegen</h3>
        {vorlagen?.length === 0 ? (
          <p className="aufgaben-leer">Noch keine Vorlage. Speichere eine Aufgabe über ihr Menü als Vorlage.</p>
        ) : (
          <fieldset disabled={laeuft || !vorlagen} className="aufgabe-dialog-felder">
            <label htmlFor="aus-vorlage-wahl">Vorlage</label>
            <select id="aus-vorlage-wahl" value={vorlageId} onChange={(e) => setVorlageId(e.target.value)} required autoFocus>
              {(vorlagen ?? []).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({ART_NAMEN[v.art]})
                </option>
              ))}
            </select>
            <label htmlFor="aus-vorlage-titel-feld">Titel</label>
            <input id="aus-vorlage-titel-feld" value={titel} onChange={(e) => setTitel(e.target.value)} maxLength={200} placeholder={vorlage?.titel ?? ""} />
            <div className="aufgabe-dialog-paar">
              <div>
                <label htmlFor="aus-vorlage-fach">Fach{fachPflicht ? "" : " (optional)"}</label>
                <select id="aus-vorlage-fach" value={fachId} onChange={(e) => setFachId(e.target.value)} required={fachPflicht}>
                  <option value="">{fachPflicht ? "Fach wählen" : "Ohne Fach"}</option>
                  {faecher.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="aus-vorlage-datum">{datumPflicht ? "Fertig bis" : "Fertig bis (optional)"}</label>
                <DatumFeld id="aus-vorlage-datum" art="zeit" value={faellig} onChange={setFaellig} required={datumPflicht} />
              </div>
            </div>
            {vorlage && vorlage.unteraufgaben.length > 0 && (
              <p className="aufgabe-dialog-hinweis">Dazu {vorlage.unteraufgaben.length} Unteraufgaben mit demselben Datum.</p>
            )}
          </fieldset>
        )}
        {fehler && (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        )}
        <div className="crud-form-actions">
          <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft || !vorlage}>
            Anlegen
          </button>
          <button type="button" className="knopf leise" onClick={onSchliessen} disabled={laeuft}>
            Abbrechen
          </button>
        </div>
      </form>
    </dialog>
  );
}
