"use client";

import { useState, useTransition } from "react";
import { wartelisteFreischalten } from "@/app/(hubs)/einstellungen/warteliste-actions";
import { Icon } from "@/components/nav-icon";

export type WartelisteZeile = {
  id: string;
  email: string;
  quelle: string;
  erstellt_am: string;
  freigeschaltet: boolean;
};

const zeit = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
const QUELLEN: Record<string, string> = { landing: "Landingpage", "warteliste-seite": "Wartelisten-Seite" };

function Eintrag({ zeile }: { zeile: WartelisteZeile }) {
  const [laeuft, starten] = useTransition();
  const [fehler, setFehler] = useState(false);

  function freischalten() {
    setFehler(false);
    starten(async () => {
      const { ok } = await wartelisteFreischalten(zeile.id);
      if (!ok) setFehler(true);
    });
  }

  return (
    <li className="wlv-eintrag">
      <div className="wlv-text">
        <span className="wlv-email">{zeile.email}</span>
        <span className="wlv-meta">
          <time dateTime={zeile.erstellt_am}>{zeit.format(new Date(zeile.erstellt_am))}</time>
          {" · "}
          {QUELLEN[zeile.quelle] ?? zeile.quelle}
        </span>
        {fehler && (
          <span className="wlv-fehler" role="alert">
            Das hat nicht geklappt. Bitte versuch es noch einmal.
          </span>
        )}
      </div>
      {zeile.freigeschaltet ? (
        <span className="wlv-frei">
          <Icon name="haken" groesse={14} />
          Freigeschaltet
        </span>
      ) : (
        <button
          type="button"
          className="knopf neben klein"
          onClick={freischalten}
          disabled={laeuft}
          aria-busy={laeuft || undefined}
          aria-label={`${zeile.email} freischalten`}
        >
          {laeuft ? "Wird freigeschaltet" : "Freischalten"}
        </button>
      )}
    </li>
  );
}

/** Warteliste für Admins: neueste zuerst, freischalten per Knopf. */
export function WartelisteVerwaltung({ eintraege }: { eintraege: WartelisteZeile[] }) {
  const frei = eintraege.filter((e) => e.freigeschaltet).length;

  if (!eintraege.length) {
    return <p className="wlv-leer">Noch hat sich niemand eingetragen.</p>;
  }

  return (
    <section className="wlv" aria-label="Einträge der Warteliste">
      <p className="wlv-summe">
        <strong>{eintraege.length}</strong> {eintraege.length === 1 ? "Eintrag" : "Einträge"}, davon{" "}
        <strong>{frei}</strong> freigeschaltet
      </p>
      <ol className="wlv-liste">
        {eintraege.map((zeile) => (
          <Eintrag key={zeile.id} zeile={zeile} />
        ))}
      </ol>
    </section>
  );
}
