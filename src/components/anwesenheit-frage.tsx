"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { anwesenheitSetzen } from "@/app/fach/actions";
import { Icon } from "@/components/nav-icon";
import { meldung } from "@/components/meldung";
import { track } from "@/lib/analytics";
import { offeneFrage, type AnwesenheitReihe, type ErfassungMitEintrag } from "@/lib/anwesenheit";
import type { StatusAusnahme } from "@/lib/termin-status";

const UEBERSPRUNGEN = "uniwars-anwesenheit-spaeter";

function uebersprungenLesen(): string[] {
  try {
    const roh = JSON.parse(window.sessionStorage.getItem(UEBERSPRUNGEN) ?? "[]");
    return Array.isArray(roh) ? roh.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * FEA-163, Paket 3: Nach dem Ende einer Vorlesung fragt die App unten in der Mitte „Warst du in Mathe 1?“.
 * Ja und Nein speichern die Anwesenheit; „Später“ (Kreuz oder Escape) fragt in diesem Tab nicht mehr nach.
 * Nicht beantwortete Termine bleiben im Kalender als offen markiert. Ausfälle fragen nicht.
 */
export function AnwesenheitFrage({
  eintraege,
  ausnahmen,
  erfasst: erfasstStart,
  faecher,
  serverJetzt,
}: {
  /** Stundenplan-Einträge aktiver Fächer */
  eintraege: (AnwesenheitReihe & { fach_id: string; start_zeit: string })[];
  /** Einzeltage von heute */
  ausnahmen: StatusAusnahme[];
  /** Erfasste Anwesenheit von heute */
  erfasst: ErfassungMitEintrag[];
  faecher: { id: string; name: string }[];
  serverJetzt: string;
}) {
  const router = useRouter();
  const [jetzt, setJetzt] = useState(() => new Date(serverJetzt));
  const [uebersprungen, setUebersprungen] = useState<string[]>([]);
  const [beantwortet, setBeantwortet] = useState<ErfassungMitEintrag[]>([]);
  const [wartet, starten] = useTransition();

  useEffect(() => {
    // Erst im Browser: sessionStorage gibt es auf dem Server nicht
    const t0 = window.setTimeout(() => {
      setUebersprungen(uebersprungenLesen());
      setJetzt(new Date());
    }, 0);
    const t = window.setInterval(() => setJetzt(new Date()), 60_000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(t);
    };
  }, []);

  const frage = offeneFrage(eintraege, ausnahmen, [...erfasstStart, ...beantwortet], jetzt, uebersprungen);
  const eintrag = frage ? eintraege.find((e) => e.id === frage.eintragId) : undefined;
  const fachName = eintrag ? (faecher.find((f) => f.id === eintrag.fach_id)?.name ?? "der Vorlesung") : "";

  function spaeter() {
    if (!frage) return;
    const neu = [...uebersprungen, `${frage.eintragId}:${frage.datum}`];
    setUebersprungen(neu);
    try {
      window.sessionStorage.setItem(UEBERSPRUNGEN, JSON.stringify(neu));
    } catch {
      // Ohne Speicher fragt die App nach dem Neuladen eben noch einmal
    }
    track("anwesenheit_frage_spaeter");
  }

  function antworten(da: boolean) {
    if (!frage) return;
    const termin = frage;
    setBeantwortet((alt) => [...alt, { eintrag_id: termin.eintragId, datum: termin.datum, da }]);
    starten(async () => {
      const ergebnis = await anwesenheitSetzen(termin.eintragId, termin.datum, da).catch(() => null);
      if (!ergebnis?.ok) {
        setBeantwortet((alt) => alt.filter((a) => !(a.eintrag_id === termin.eintragId && a.datum === termin.datum)));
        meldung(ergebnis?.fehler ?? "Speichern hat nicht geklappt.");
        return;
      }
      track("anwesenheit_erfasst", { stand: da ? "da" : "gefehlt", quelle: "frage" });
      router.refresh();
    });
  }

  if (!frage || !eintrag) return null;

  return (
    <section
      className="anwesenheit-frage"
      aria-label="Anwesenheit"
      onKeyDown={(e) => {
        if (e.key === "Escape") spaeter();
      }}
    >
      <p>
        Warst du in <strong>{fachName}</strong>?
        <span className="anwesenheit-frage-zeit">
          {" "}
          Heute, <span className="zahl">{eintrag.start_zeit.slice(0, 5)}</span> bis <span className="zahl">{eintrag.end_zeit.slice(0, 5)}</span>
        </span>
      </p>
      <div className="anwesenheit-frage-knoepfe">
        <button type="button" className="knopf neben klein" disabled={wartet} onClick={() => antworten(true)}>
          Ja
        </button>
        <button type="button" className="knopf leise klein" disabled={wartet} onClick={() => antworten(false)}>
          Nein
        </button>
        <button type="button" className="knopf leise klein nur-symbol" aria-label="Später fragen" onClick={spaeter}>
          <Icon name="schliessen" />
        </button>
      </div>
    </section>
  );
}
