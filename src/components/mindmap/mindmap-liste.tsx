"use client";

import { mindmapAnlegen, mindmapLoeschen } from "@/app/(hubs)/mindmap/actions";
import { ObjektListe, type ObjektEintrag } from "@/components/hubs/objekt-liste";
import type { FachOption } from "@/lib/fach-option";

export function MindmapListe({ eintraege, faecher }: { eintraege: ObjektEintrag[]; faecher: FachOption[] }) {
  return (
    <ObjektListe
      hub="Mindmap"
      einheit={["Mindmap", "Mindmaps"]}
      untertitel="Themen visuell strukturieren, Tab für einen Unterpunkt, Enter für einen weiteren Punkt."
      icon="mindmap"
      neuLabel="Neue Mindmap"
      leerTitel="Noch keine Mindmaps."
      leerText="Sammle die Themen deiner nächsten Klausur auf einen Blick."
      ohneTitel="Unbenannte Mindmap"
      basisPfad="/mindmap"
      eventName="mindmap"
      eintraege={eintraege}
      faecher={faecher}
      anlegen={mindmapAnlegen}
      loeschen={mindmapLoeschen}
      nameAbfragen="Neue Mindmap"
    />
  );
}
