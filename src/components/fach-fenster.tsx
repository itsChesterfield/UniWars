"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { updateFach, archiveFach, type FachInput } from "@/app/fach/actions";
import type { Tables } from "@/lib/supabase/types";
import type { ErfassungMitEintrag } from "@/lib/anwesenheit";
import type { StatusAusnahme } from "@/lib/termin-status";
import { naechsteFarbe } from "@/lib/fach-farben";
import { MaterialDialog } from "@/components/dateiablage/material-dialog";
import { FachAnwesenheit } from "@/components/fach-anwesenheit";
import { FachFarbWahl } from "@/components/fach-farb-wahl";
import { meldung } from "@/components/meldung";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { berlinDatum } from "@/lib/zeit";

type Fach = Tables<"fach">;
type Eintrag = Tables<"stundenplan_eintrag">;

function formularAus(fach: Fach): FachInput {
  return {
    name: fach.name,
    semester: fach.semester,
    farbe: fach.farbe,
    ects: fach.ects,
    anwesenheitspflicht: fach.anwesenheitspflicht,
    max_fehltage: fach.max_fehltage,
    vorlesungsmodus_fragen: fach.vorlesungsmodus_fragen,
  };
}

/**
 * FEA-163: Klick auf den Fachnamen einer Veranstaltung. Ein Fenster mit Anwesenheit (da, gefehlt, offen)
 * und darunter dem Formular zum Bearbeiten. Ersetzt die frühere Seite „Fächer“.
 */
export function FachFenster({
  fach,
  eintraege,
  ausnahmen,
  erfasst,
  von,
  jetzt,
  schliessen,
}: {
  fach: Fach;
  /** Stundenplan-Einträge dieses Fachs */
  eintraege: Eintrag[];
  ausnahmen: StatusAusnahme[];
  erfasst: ErfassungMitEintrag[];
  /** Zählbeginn der Anwesenheit (JJJJ-MM-TT) */
  von: string;
  jetzt: Date;
  schliessen: () => void;
}) {
  const router = useRouter();
  const [stand, setStand] = useState(fach);
  const [form, setForm] = useState<FachInput>(() => formularAus(fach));
  const [fehler, setFehler] = useState<string | null>(null);
  const [wartet, starten] = useTransition();

  function speichern(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    starten(async () => {
      try {
        const neu = await updateFach(fach.id, form);
        setStand(neu);
        posthog.capture("fach_bearbeitet", { fach_id: fach.id });
        meldung("Fach gespeichert.", "hinweis");
        router.refresh();
        schliessen();
      } catch {
        setFehler("Speichern hat nicht geklappt.");
      }
    });
  }

  function archivieren() {
    setFehler(null);
    starten(async () => {
      try {
        await archiveFach(fach.id);
        posthog.capture("fach_archiviert", { fach_id: fach.id });
        meldung(`${fach.name} archiviert. Die Unterlagen findest du in der Dateiablage unter „Archiviert“.`, "hinweis");
        router.refresh();
        schliessen();
      } catch {
        setFehler("Archivieren hat nicht geklappt.");
      }
    });
  }

  return (
    <MaterialDialog titel={stand.name} schliessen={schliessen}>
      <FachAnwesenheit
        fach={stand}
        eintraege={eintraege}
        ausnahmen={ausnahmen}
        erfasst={erfasst}
        von={von}
        jetzt={jetzt}
        onFehltage={(fehltage) => setStand((f) => ({ ...f, fehltage_genutzt: fehltage }))}
      />

      <form className="crud-form fach-fenster-form" onSubmit={speichern} aria-labelledby={`fach-fenster-${fach.id}`}>
        <h3 id={`fach-fenster-${fach.id}`}>Fach bearbeiten</h3>

        {fehler && (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        )}

        <label htmlFor="fach-name">Name</label>
        <input id="fach-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />

        <div className="crud-form-reihe">
          <div>
            <label htmlFor="fach-semester">Semester</label>
            <input id="fach-semester" value={form.semester ?? ""} onChange={(e) => setForm((f) => ({ ...f, semester: e.target.value || null }))} />
          </div>
          <div>
            <label htmlFor="fach-ects">ECTS</label>
            <input
              id="fach-ects"
              type="number"
              inputMode="decimal"
              step="0.5"
              min="0"
              value={form.ects ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, ects: e.target.value === "" ? null : Number(e.target.value) }))}
            />
          </div>
        </div>

        <FachFarbWahl wert={form.farbe ?? naechsteFarbe([])} onWahl={(farbe) => setForm((f) => ({ ...f, farbe }))} />

        <label className="fach-checkbox">
          <input type="checkbox" checked={form.anwesenheitspflicht} onChange={(e) => setForm((f) => ({ ...f, anwesenheitspflicht: e.target.checked }))} />
          Anwesenheitspflicht
        </label>

        {form.anwesenheitspflicht && (
          <>
            <label htmlFor="fach-max-fehltage">Höchstens erlaubte Fehltage</label>
            <input
              id="fach-max-fehltage"
              type="number"
              inputMode="numeric"
              min="0"
              value={form.max_fehltage ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, max_fehltage: e.target.value === "" ? null : Number(e.target.value) }))}
            />
          </>
        )}

        <label className="fach-checkbox">
          <input
            type="checkbox"
            checked={form.vorlesungsmodus_fragen !== false}
            onChange={(e) => setForm((f) => ({ ...f, vorlesungsmodus_fragen: e.target.checked }))}
          />
          Vor Vorlesungen den Vorlesungsmodus anbieten
        </label>

        <div className="crud-form-actions">
          <button type="submit" className="knopf haupt" disabled={wartet} aria-busy={wartet}>
            {wartet ? "Speichern…" : "Speichern"}
          </button>
          <button type="button" className="knopf leise" onClick={archivieren} disabled={wartet}>
            Archivieren
          </button>
        </div>
      </form>
    </MaterialDialog>
  );
}

/**
 * FEA-163: Knopf „Fächer“ im Kopf von Termine. Öffnet jedes Fach, auch ohne Termin in dieser Woche
 * (die frühere Seite „Fächer“ gibt es nicht mehr).
 */
export function FaecherMenue({
  faecher,
  stundenplan,
  ausnahmen,
  erfasst,
  anwesenheitAb,
}: {
  faecher: Fach[];
  stundenplan: Eintrag[];
  ausnahmen: StatusAusnahme[];
  erfasst: ErfassungMitEintrag[];
  anwesenheitAb?: string;
}) {
  const [offen, setOffen] = useState<{ id: string; jetzt: Date } | null>(null);
  const fach = offen ? faecher.find((f) => f.id === offen.id) : undefined;
  if (faecher.length === 0) return null;
  return (
    <>
      <DreiPunkteMenue
        klasse="faecher-menue"
        label="Fach öffnen"
        knopfInhalt="Fächer"
        punkte={faecher.map((f) => ({ label: f.name, farbe: f.farbe, onClick: () => setOffen({ id: f.id, jetzt: new Date() }) }))}
      />
      {offen && fach && (
        <FachFenster
          key={fach.id}
          fach={fach}
          eintraege={stundenplan.filter((e) => e.fach_id === fach.id)}
          ausnahmen={ausnahmen}
          erfasst={erfasst}
          von={anwesenheitAb ?? berlinDatum(offen.jetzt)}
          jetzt={offen.jetzt}
          schliessen={() => setOffen(null)}
        />
      )}
    </>
  );
}
