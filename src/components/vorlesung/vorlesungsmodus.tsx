"use client";

import { useCallback, useState, useTransition } from "react";
import Link from "next/link";
import { mitschriftAnlegen, notizSpeichern } from "@/app/(hubs)/notizen/actions";
import { Bereichskopf } from "@/components/hubs/bereichskopf";
import { NotizEditorFlaeche } from "@/components/notizen/notiz-editor-flaeche";
import type { LinkZiel } from "@/components/notizen/werkzeugleiste";
import type { LinkAufloesung } from "@/components/notizen/editor-erweiterungen";
import { DiktatKnopf } from "@/components/ki/diktat-knopf";
import { SpeicherStatusAnzeige } from "@/components/bewegung/speicher-status";
import { meldung } from "@/components/meldung";
import { track } from "@/lib/analytics";
import { inZweiterAnsichtOeffnen } from "@/lib/geteilte-ansicht";
import { useAutoSpeichern } from "@/lib/hubs/auto-speichern";
import { istPdfName, zielZerlegen } from "@/lib/notizen/wikilinks";
import type { TerminStatus } from "@/lib/termin-status";
import { vorlesungLage } from "@/lib/vorlesungsmodus";

type Eintrag = { id: string; titel: string };
type Mitschrift = { id: string; titel: string; inhalt: string; fach_id: string | null };

/**
 * FEA-163 Paket 5: Vorlesungsmodus. Links die Mitschrift des Termins (wird erst auf Wunsch angelegt),
 * rechts PDFs, Notizen und Aufnahmen des Fachs. Alles daneben öffnet sich in der zweiten Ansicht,
 * damit die Mitschrift offen bleibt.
 */
export function Vorlesungsmodus({
  eintragId,
  datum,
  heute,
  fach,
  zeit,
  raum,
  dozent,
  status,
  mitschrift: mitschriftStart,
  pdfs,
  notizen,
  aufnahmen,
}: {
  eintragId: string;
  datum: string;
  heute: string;
  fach: { id: string; name: string; farbe: string | null };
  zeit: { start: string; ende: string };
  raum: string | null;
  dozent: string | null;
  status: TerminStatus;
  mitschrift: Mitschrift | null;
  pdfs: { id: string; name: string }[];
  notizen: Eintrag[];
  aufnahmen: Eintrag[];
}) {
  const [mitschrift, setMitschrift] = useState(mitschriftStart);
  const [legtAn, anlegen] = useTransition();

  function beginnen() {
    anlegen(async () => {
      const neu = await mitschriftAnlegen(eintragId, datum).catch(() => null);
      if (!neu) {
        meldung("Die Mitschrift konnte nicht angelegt werden.");
        return;
      }
      track("vorlesungsmodus_mitschrift", { neu: true });
      setMitschrift({ id: neu.id, titel: neu.titel, inhalt: neu.inhalt, fach_id: neu.fach_id });
    });
  }

  const lage = vorlesungLage(datum, heute, zeit, raum, status);

  return (
    <div className="vorlesung">
      <Bereichskopf titel={fach.name} lage={{ text: dozent?.trim() ? `${lage} · ${dozent.trim()}` : lage }} />

      <div className="vorlesung-raster">
        <section className="vorlesung-mitschrift" aria-labelledby="vorlesung-mitschrift-titel">
          <h2 id="vorlesung-mitschrift-titel" className="vorlesung-abschnitt">
            Mitschrift
          </h2>
          {mitschrift ? (
            <MitschriftEditor mitschrift={mitschrift} farbe={fach.farbe} pdfs={pdfs} notizen={notizen} />
          ) : (
            <div className="vorlesung-start">
              <p>Eine Notiz für diese Vorlesung, mit Datum im Titel. Sie liegt danach bei deinen Notizen im Fach.</p>
              <button type="button" className="knopf haupt" onClick={beginnen} disabled={legtAn} aria-busy={legtAn}>
                {legtAn ? "Wird angelegt …" : "Mitschrift beginnen"}
              </button>
            </div>
          )}
        </section>

        <aside className="vorlesung-seite" aria-label={`Unterlagen zu ${fach.name}`}>
          <Liste
            titel="PDFs"
            leer="Noch keine PDFs in diesem Fach."
            eintraege={pdfs.map((p) => ({ id: p.id, titel: p.name }))}
            oeffnen={(id) => {
              track("vorlesungsmodus_geoeffnet", { art: "pdf" });
              inZweiterAnsichtOeffnen(`/pdf-reader/${id}`, "rechts");
            }}
          />
          <Liste
            titel="Notizen"
            leer="Noch keine weiteren Notizen in diesem Fach."
            eintraege={notizen}
            oeffnen={(id) => {
              track("vorlesungsmodus_geoeffnet", { art: "notiz" });
              inZweiterAnsichtOeffnen(`/notizen?id=${id}`, "rechts");
            }}
          />
          <Liste
            titel="Aufnahmen"
            leer="Noch keine Aufnahmen in diesem Fach."
            eintraege={aufnahmen}
            oeffnen={(id) => {
              track("vorlesungsmodus_geoeffnet", { art: "aufnahme" });
              inZweiterAnsichtOeffnen(`/transkription/${id}`, "rechts");
            }}
          />
          <Link href="/transkription" className="knopf leise klein vorlesung-aufnahme">
            Neue Aufnahme
          </Link>
        </aside>
      </div>
    </div>
  );
}

function Liste({
  titel,
  leer,
  eintraege,
  oeffnen,
}: {
  titel: string;
  leer: string;
  eintraege: Eintrag[];
  oeffnen: (id: string) => void;
}) {
  return (
    <section className="vorlesung-liste">
      <h2 className="vorlesung-abschnitt">{titel}</h2>
      {eintraege.length === 0 ? (
        <p className="vorlesung-leer">{leer}</p>
      ) : (
        <ul>
          {eintraege.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => oeffnen(e.id)} title="Öffnet sich daneben">
                {e.titel.trim() || "Ohne Titel"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MitschriftEditor({
  mitschrift,
  farbe,
  pdfs,
  notizen,
}: {
  mitschrift: Mitschrift;
  farbe: string | null;
  pdfs: { id: string; name: string }[];
  notizen: Eintrag[];
}) {
  const { status, aendern } = useAutoSpeichern<{ inhalt: string }>((aenderung) => notizSpeichern(mitschrift.id, aenderung));

  const ziele: LinkZiel[] = [
    ...notizen.filter((n) => n.titel.trim()).map((n) => ({ id: n.id, name: n.titel.trim(), art: "notiz" as const })),
    ...pdfs.map((p) => ({ id: p.id, name: p.name, art: "pdf" as const })),
  ];

  const finden = useCallback(
    (name: string) => {
      const n = name.trim().toLowerCase();
      return istPdfName(name)
        ? { art: "pdf" as const, treffer: pdfs.find((p) => p.name.toLowerCase() === n) }
        : { art: "notiz" as const, treffer: notizen.find((x) => x.titel.trim().toLowerCase() === n) };
    },
    [pdfs, notizen],
  );

  const aufloesen = useCallback(
    (ziel: string): LinkAufloesung => {
      const { art, treffer } = finden(zielZerlegen(ziel).name);
      return { art: treffer ? art : "fehlt" };
    },
    [finden],
  );

  const linkOeffnen = useCallback(
    (ziel: string) => {
      const { name, seite } = zielZerlegen(ziel);
      const { art, treffer } = finden(name);
      if (!treffer) {
        meldung(`„${name}“ gibt es in diesem Fach nicht.`, "hinweis");
        return;
      }
      inZweiterAnsichtOeffnen(art === "pdf" ? `/pdf-reader/${treffer.id}${seite ? `?seite=${seite}` : ""}` : `/notizen?id=${treffer.id}`, "rechts");
    },
    [finden],
  );

  return (
    <div className="vorlesung-editor">
      <div className="vorlesung-editor-kopf">
        <Link href={`/notizen?id=${mitschrift.id}`} className="vorlesung-editor-titel">
          {mitschrift.titel}
        </Link>
        <SpeicherStatusAnzeige status={status} />
      </div>
      <NotizEditorFlaeche
        notizId={mitschrift.id}
        farbe={farbe}
        wert={mitschrift.inhalt}
        platzhalter="Mitschreiben … PDFs daneben öffnen und Stellen hineinziehen"
        label="Mitschrift"
        ziele={ziele}
        aufloesen={aufloesen}
        onLinkOeffnen={linkOeffnen}
        werkzeugExtra={(e) => (
          <DiktatKnopf klasse="md-diktat" onText={(text) => e.chain().focus().insertContent({ type: "text", text: `${text} ` }).run()} />
        )}
        onAendern={(inhalt) => aendern({ inhalt })}
      />
    </div>
  );
}
