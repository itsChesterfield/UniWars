"use client";

import { fachFarbe } from "@/lib/fach-farben";
import { useEffect, type CSSProperties } from "react";
import { usePathname, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import type { FachOption } from "@/lib/fach-option";
import { track } from "@/lib/analytics";
import { fachMerken, gemerktesFach } from "@/lib/fach-merken";

/**
 * Fach-Filter als Menü im Bereichskopf (statt einer Pillenreihe unter jedem Kopf).
 * Die Wahl gilt, bis der Tab geschlossen wird, auch im nächsten Bereich: Wer einen Abend Statistik macht,
 * wählt das Fach einmal. Der Knopf zeigt das gewählte Fach im Akzent, damit kein Filter unbemerkt wirkt.
 */
export function FachMenue({ faecher }: { faecher: FachOption[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ausAdresse = searchParams.get("fachId");
  const aktiv = faecher.find((f) => f.id === ausAdresse) ?? null;

  // Beim Öffnen eines Bereichs: die Adresse gewinnt (Link, Lesezeichen), sonst gilt die Wahl aus diesem Tab.
  // Läuft bei jeder Änderung, tut aber nur etwas, wenn Adresse und Wahl auseinanderliegen.
  useEffect(() => {
    if (ausAdresse) {
      if (faecher.some((f) => f.id === ausAdresse)) fachMerken(ausAdresse);
      return;
    }
    const gemerkt = gemerktesFach();
    if (gemerkt && faecher.some((f) => f.id === gemerkt)) window.history.replaceState(null, "", zielAdresse(pathname, searchParams, gemerkt));
  }, [ausAdresse, faecher, pathname, searchParams]);

  function waehlen(fachId: string | null) {
    track("fach_filter_gesetzt", { alle: fachId === null });
    fachMerken(fachId);
    // Gefiltert wird im Browser (alle Daten des Bereichs sind geladen): nur die Adresse ändern, ohne Server-Aufruf
    // (Next.js verfolgt replaceState mit). Ersetzen statt neuer Eintrag: Der Filter ist eine Einstellung für den Tab,
    // „Zurück“ führt zur vorigen Seite und nicht zum vorigen Filter (der Effekt oben würde ihn sonst gleich wieder setzen).
    window.history.replaceState(null, "", zielAdresse(pathname, searchParams, fachId));
  }

  if (faecher.length === 0) return null;

  return (
    <DreiPunkteMenue
      klasse="fach-menue"
      label="Nach Fach filtern"
      knopfAn={aktiv !== null}
      knopfInhalt={
        aktiv ? (
          <>
            <i className="menue-farbe" style={{ "--c": fachFarbe(aktiv.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden />
            <span className="fach-menue-name">{aktiv.name}</span>
            <span className="sr-only">, Filter ändern</span>
          </>
        ) : (
          "Alle Fächer"
        )
      }
      punkte={[
        { label: "Alle Fächer", gewaehlt: aktiv === null, onClick: () => waehlen(null) },
        ...faecher.map((f) => ({ label: f.name, farbe: fachFarbe(f.farbe), gewaehlt: aktiv?.id === f.id, onClick: () => waehlen(f.id) })),
      ]}
    />
  );
}

function zielAdresse(pathname: string, searchParams: ReadonlyURLSearchParams, fachId: string | null) {
  const params = new URLSearchParams(searchParams.toString());
  if (fachId) params.set("fachId", fachId);
  else params.delete("fachId");
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
