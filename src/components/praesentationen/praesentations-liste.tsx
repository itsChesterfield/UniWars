"use client";

import { praesentationAnlegen, praesentationLoeschen } from "@/app/(hubs)/praesentationen/actions";
import { ObjektListe, type ObjektEintrag } from "@/components/hubs/objekt-liste";
import { FolieAnsicht } from "@/components/praesentationen/folie-ansicht";
import type { FachOption } from "@/lib/fach-option";
import { neueFolie, type Design, type Folie } from "@/lib/praesentationen/folien";

export type PraesentationsEintrag = ObjektEintrag & { ersteFolie: Folie | null; design: Design };

export function PraesentationsListe({
  eintraege,
  faecher,
}: {
  eintraege: PraesentationsEintrag[];
  faecher: FachOption[];
  kiVerfuegbar: boolean;
}) {
  const nachId = new Map(eintraege.map((e) => [e.id, e]));
  return (
    <>
      <ObjektListe
        hub="Präsentationen"
        einheit={["Präsentation", "Präsentationen"]}
        untertitel="Einfache Referatsfolien, präsentieren im Vollbild oder als PDF exportieren."
        icon="praesentation"
        neuLabel="Neue Präsentation"
        leerTitel="Noch keine Präsentationen."
        leerText="Bereite dein nächstes Referat vor."
        ohneTitel="Unbenannte Präsentation"
        basisPfad="/praesentationen"
        eventName="praesentation"
        eintraege={eintraege}
        faecher={faecher}
        anlegen={praesentationAnlegen}
        loeschen={praesentationLoeschen}
        vorschau={(id) => {
          const e = nachId.get(id);
          if (!e) return null;
          // Ohne Folien: Titelfolie mit dem Namen der Präsentation im gewählten Design
          return <FolieAnsicht folie={e.ersteFolie ?? neueFolie("TITEL", e.titel)} design={e.design} />;
        }}
      />
    </>
  );
}
