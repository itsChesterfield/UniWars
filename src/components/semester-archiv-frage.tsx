"use client";

import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { semesterArchivieren, semesterZurueckholen } from "@/app/fach/actions";
import { MaterialDialog } from "@/components/dateiablage/material-dialog";
import { StundenplanFotoDialog } from "@/components/stundenplan-foto-dialog";
import { Icon } from "@/components/nav-icon";
import { meldung } from "@/components/meldung";
import { track } from "@/lib/analytics";
import { fachFarbe } from "@/lib/fach-farben";
import { archivVorschlag, semesterName, type Art, type SemesterTermine } from "@/lib/semester";

const SPAETER = "uniwars-archiv-spaeter";

type Fach = { id: string; name: string; farbe: string | null; erstellt_am: string; semester_kennung: string | null };

function spaeterLesen(): { kennung: string; datum: string } | null {
  try {
    const wert: unknown = JSON.parse(window.localStorage.getItem(SPAETER) ?? "null");
    if (wert && typeof wert === "object" && "kennung" in wert && "datum" in wert && typeof wert.kennung === "string" && typeof wert.datum === "string") {
      return { kennung: wert.kennung, datum: wert.datum };
    }
  } catch {
    // kaputter Wert: wie nie gesetzt
  }
  return null;
}

/**
 * FEA-163, Paket 7: Ab dem Tag nach der letzten Vorlesung fragt die App „WiSe 26/27 ist vorbei. Fächer archivieren?“.
 * Der Dialog hakt alle Fächer des Semesters an; abgehakte laufen im nächsten Semester weiter. Danach:
 * neuen Stundenplan per Foto hochladen oder das Semester zurückholen. „Später“ fragt am nächsten Tag wieder.
 */
export function SemesterArchivFrage({
  faecher,
  termine,
  art,
  land,
  heute,
}: {
  /** Aktive Fächer */
  faecher: Fach[];
  termine: SemesterTermine | null;
  art: Art;
  land: string;
  /** Kalendertag in Berlin */
  heute: string;
}) {
  const router = useRouter();
  const [spaeter, setSpaeter] = useState<{ kennung: string; datum: string } | null | undefined>(undefined);
  const [dialog, setDialog] = useState(false);
  const [weiter, setWeiter] = useState<string[]>([]);
  const [fertig, setFertig] = useState<{ kennung: string; anzahl: number } | null>(null);
  const [foto, setFoto] = useState(false);
  const [wartet, starten] = useTransition();

  useEffect(() => {
    // Erst im Browser: localStorage gibt es auf dem Server nicht
    const t = window.setTimeout(() => setSpaeter(spaeterLesen()), 0);
    return () => window.clearTimeout(t);
  }, []);

  const vorschlag = termine ? archivVorschlag(faecher, termine, heute, art, land) : null;
  const zurueckgestellt = spaeter && vorschlag && spaeter.kennung === vorschlag.kennung && spaeter.datum === heute;
  const name = (kennung: string) => semesterName(kennung, land, true);

  function spaeterFragen() {
    if (!vorschlag) return;
    const wert = { kennung: vorschlag.kennung, datum: heute };
    setSpaeter(wert);
    try {
      window.localStorage.setItem(SPAETER, JSON.stringify(wert));
    } catch {
      // ohne Speicher fragt das Banner beim nächsten Laden wieder
    }
    track("semester_archiv_frage", { antwort: "spaeter" });
  }

  function archivieren() {
    if (!vorschlag) return;
    const kennung = vorschlag.kennung;
    starten(async () => {
      const ergebnis = await semesterArchivieren(kennung, weiter).catch(() => null);
      if (!ergebnis?.ok) {
        meldung("Archivieren hat nicht geklappt.");
        return;
      }
      track("semester_archiviert", { anzahl: ergebnis.anzahl, weiter: weiter.length });
      setDialog(false);
      setWeiter([]);
      if (ergebnis.anzahl === 0) meldung("Alle Fächer laufen im nächsten Semester weiter.", "hinweis");
      else setFertig({ kennung, anzahl: ergebnis.anzahl });
      router.refresh();
    });
  }

  function zurueckholen() {
    if (!fertig) return;
    const kennung = fertig.kennung;
    starten(async () => {
      const ergebnis = await semesterZurueckholen(kennung).catch(() => null);
      if (!ergebnis?.ok) {
        meldung("Zurückholen hat nicht geklappt.");
        return;
      }
      track("semester_zurueckgeholt", { anzahl: ergebnis.anzahl, quelle: "banner" });
      setFertig(null);
      meldung(`${name(kennung)} ist wieder da.`, "hinweis");
      router.refresh();
    });
  }

  if (foto) {
    return (
      <StundenplanFotoDialog
        faecher={faecher.map((f) => ({ id: f.id, name: f.name, farbe: f.farbe }))}
        onSchliessen={() => setFoto(false)}
        onUebernommen={() => {
          setFoto(false);
          router.refresh();
        }}
      />
    );
  }

  if (fertig) {
    return (
      <section className="archiv-frage" aria-label="Semester archiviert" aria-live="polite">
        <p>
          {fertig.anzahl === 1 ? "1 Fach" : `${fertig.anzahl} Fächer`} aus {name(fertig.kennung)} archiviert.
        </p>
        <div className="archiv-frage-knoepfe">
          <button
            type="button"
            className="knopf haupt klein"
            onClick={() => {
              setFertig(null);
              setFoto(true);
            }}
          >
            Neuen Stundenplan hochladen
          </button>
          <button type="button" className="knopf leise klein" disabled={wartet} onClick={zurueckholen}>
            Zurückholen
          </button>
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Schließen" onClick={() => setFertig(null)}>
            <Icon name="schliessen" />
          </button>
        </div>
      </section>
    );
  }

  if (!vorschlag || spaeter === undefined || zurueckgestellt) return null;

  return (
    <>
      <section className="archiv-frage" aria-label="Semester archivieren" aria-live="polite">
        <p>{name(vorschlag.kennung)} ist vorbei. Fächer archivieren?</p>
        <div className="archiv-frage-knoepfe">
          <button type="button" className="knopf haupt klein" onClick={() => setDialog(true)}>
            Archivieren
          </button>
          <button type="button" className="knopf leise klein" onClick={spaeterFragen}>
            Später
          </button>
        </div>
      </section>

      {dialog && (
        <MaterialDialog titel={`${name(vorschlag.kennung)} archivieren`} schliessen={() => setDialog(false)}>
          <div className="archiv-dialog">
            <p>Archivierte Fächer verschwinden aus Kalender und Hub. Ihre Inhalte findest du in der Dateiablage unter „Archiviert“. Nimm den Haken weg bei Fächern, die im nächsten Semester weiterlaufen.</p>
            <fieldset>
              <legend>Fächer</legend>
              {vorschlag.faecher.map((f) => (
                <label key={f.id} className="fach-checkbox">
                  <input
                    type="checkbox"
                    checked={!weiter.includes(f.id)}
                    onChange={(e) => setWeiter((alt) => (e.target.checked ? alt.filter((id) => id !== f.id) : [...alt, f.id]))}
                  />
                  <span className="archiv-fach-farbe" style={{ "--c": fachFarbe(f.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden="true" />
                  {f.name}
                </label>
              ))}
            </fieldset>
            <div className="archiv-dialog-knoepfe">
              <button type="button" className="knopf haupt" disabled={wartet} aria-busy={wartet} onClick={archivieren}>
                {wartet ? "Archiviert …" : "Archivieren"}
              </button>
              <button type="button" className="knopf leise" onClick={() => setDialog(false)}>
                Abbrechen
              </button>
            </div>
          </div>
        </MaterialDialog>
      )}
    </>
  );
}
