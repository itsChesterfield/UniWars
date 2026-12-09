"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { vorlesungsmodusFragenSetzen } from "@/app/fach/actions";
import { meldung } from "@/components/meldung";
import { track } from "@/lib/analytics";
import type { SemesterTermine } from "@/lib/semester";
import type { StatusAusnahme } from "@/lib/termin-status";
import { naechsteVorlesungen, type BaldReihe } from "@/lib/vorlesung-bald";
import {
  MODUS_ERLEDIGT_SCHLUESSEL,
  erledigtAufraeumen,
  erledigtLesen,
  modusFrage,
  modusKandidat,
  modusSchluessel,
  vorlesungsmodusPfad,
} from "@/lib/vorlesungsmodus";
import { berlinDatum } from "@/lib/zeit";

function erledigtSpeichern(liste: string[]) {
  try {
    window.localStorage.setItem(MODUS_ERLEDIGT_SCHLUESSEL, JSON.stringify(liste));
  } catch {
    // Ohne Speicher fragt das Banner nach dem Neuladen eben noch einmal
  }
}

/**
 * FEA-163, Paket 5: 5 Minuten vor Beginn einer Vorlesung, solange die App offen ist, fragt ein Banner
 * „Mathe 1 beginnt um 10:00. Vorlesungsmodus starten?“. Beantwortete Termine merkt sich der Browser,
 * damit das Banner beim Neuladen nicht wiederkommt. Ausfälle, vorlesungsfreie Zeit und Fächer mit
 * „nicht mehr fragen“ lösen nichts aus (Rechnung in lib/vorlesung-bald.ts und lib/vorlesungsmodus.ts).
 */
export function VorlesungsmodusFrage({
  eintraege,
  ausnahmen,
  faecher,
  semester,
  serverJetzt,
}: {
  eintraege: BaldReihe[];
  /** Einzeltage von heute und morgen */
  ausnahmen: StatusAusnahme[];
  /** Aktive Fächer */
  faecher: { id: string; name: string; vorlesungsmodus_fragen: boolean }[];
  semester: SemesterTermine | null;
  serverJetzt: string;
}) {
  const router = useRouter();
  const pfad = usePathname();
  const [jetzt, setJetzt] = useState(() => new Date(serverJetzt));
  // Bis der Speicher gelesen ist, nichts zeigen: sonst blitzt ein schon beantwortetes Banner auf
  const [erledigt, setErledigt] = useState<string[] | null>(null);
  const [abbestellt, setAbbestellt] = useState<string[]>([]);
  const [wartet, starten] = useTransition();

  useEffect(() => {
    const t0 = window.setTimeout(() => {
      const gestern = berlinDatum(new Date(Date.now() - 86_400_000));
      let gelesen: string[] = [];
      try {
        gelesen = erledigtAufraeumen(erledigtLesen(window.localStorage.getItem(MODUS_ERLEDIGT_SCHLUESSEL)), gestern);
      } catch {
        gelesen = [];
      }
      setErledigt(gelesen);
      setJetzt(new Date());
    }, 0);
    const t = window.setInterval(() => setJetzt(new Date()), 30_000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(t);
    };
  }, []);

  const aktiv = faecher.map((f) => f.id);
  const fragen = new Set(faecher.filter((f) => f.vorlesungsmodus_fragen && !abbestellt.includes(f.id)).map((f) => f.id));
  const bald = naechsteVorlesungen(eintraege, ausnahmen, jetzt, 5, { semester, aktiveFaecher: aktiv });
  const termin = erledigt ? modusKandidat(bald, fragen, erledigt) : null;
  // Wer schon im Vorlesungsmodus dieses Termins ist, braucht die Frage nicht
  const schonDa = termin ? pfad === `/vorlesung/${termin.eintragId}` : false;
  const sichtbar = Boolean(termin && !schonDa);
  const fachName = termin ? (faecher.find((f) => f.id === termin.fachId)?.name ?? "Die Vorlesung") : "";

  function erledigen() {
    if (!termin) return;
    const neu = [...(erledigt ?? []), modusSchluessel(termin.eintragId, termin.datum)];
    setErledigt(neu);
    erledigtSpeichern(neu);
  }

  useEffect(() => {
    if (!sichtbar) return;
    function taste(e: KeyboardEvent) {
      // Offene Dialoge schließen zuerst sich selbst
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      erledigen();
      track("vorlesungsmodus_frage", { antwort: "escape" });
    }
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  if (!sichtbar || !termin) return null;

  function ja() {
    if (!termin) return;
    erledigen();
    track("vorlesungsmodus_frage", { antwort: "ja" });
    router.push(vorlesungsmodusPfad(termin.eintragId, termin.datum));
  }

  function nein() {
    erledigen();
    track("vorlesungsmodus_frage", { antwort: "nein" });
  }

  function nichtMehr() {
    if (!termin) return;
    const fachId = termin.fachId;
    const name = fachName;
    setAbbestellt((alt) => [...alt, fachId]);
    erledigen();
    starten(async () => {
      const ergebnis = await vorlesungsmodusFragenSetzen(fachId, false).catch(() => null);
      if (!ergebnis?.ok) {
        setAbbestellt((alt) => alt.filter((id) => id !== fachId));
        meldung("Speichern hat nicht geklappt.");
        return;
      }
      track("vorlesungsmodus_frage", { antwort: "nie" });
      meldung(`Für ${name} fragen wir nicht mehr. Ändern kannst du das im Kalender mit Klick aufs Fach.`, "hinweis");
    });
  }

  return (
    <section className="modus-frage" aria-label="Vorlesungsmodus" aria-live="polite">
      <p>{modusFrage(fachName, termin.beginn)}</p>
      <div className="modus-frage-knoepfe">
        <button type="button" className="knopf haupt klein" onClick={ja}>
          Ja
        </button>
        <button type="button" className="knopf leise klein" onClick={nein}>
          Nein
        </button>
        <button type="button" className="knopf leise klein" disabled={wartet} onClick={nichtMehr} aria-label={`Für ${fachName} nicht mehr fragen`}>
          Nicht mehr fragen
        </button>
      </div>
    </section>
  );
}
