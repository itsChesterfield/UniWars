"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LOESCH_START, loeschenAbgleichen, loeschenBeginnt, loeschenFertig } from "@/lib/loeschen";

/**
 * FEA-140: gemeinsames Löschen für Listen. Der Eintrag verschwindet sofort; schlägt das Löschen fehl,
 * erscheint er wieder und der Fehler geht an den Aufrufer (für die Meldung mit „Erneut versuchen“).
 * Aufgefrischt wird erst, wenn keine Löschung mehr läuft (Regel in `lib/loeschen.ts`).
 * Bewusst ohne `startTransition`: React wartet sonst, bis alle Löschungen fertig sind, und zeigt erst dann etwas.
 * `vorhanden`: Schlüssel der aktuellen Serverdaten. Fehlt ein gelöschter Eintrag dort, endet sein Ausblenden,
 * damit er wieder erscheint, wenn er anderswo wiederhergestellt wird.
 */
export function useLoeschen(vorhanden?: readonly string[], nachher?: () => void) {
  const router = useRouter();
  const stand = useRef(LOESCH_START);
  const [ausgeblendet, setAusgeblendet] = useState<ReadonlySet<string>>(LOESCH_START.ausgeblendet);
  const nachherRef = useRef(nachher);
  useEffect(() => {
    nachherRef.current = nachher;
  }, [nachher]);

  const vorhandenText = vorhanden ? vorhanden.join("\n") : null;
  useEffect(() => {
    if (vorhandenText === null) return;
    const neu = loeschenAbgleichen(stand.current, vorhandenText ? vorhandenText.split("\n") : []);
    if (neu === stand.current) return;
    stand.current = neu;
    setAusgeblendet(neu.ausgeblendet);
  }, [vorhandenText]);

  const loeschen = useCallback(
    async (id: string, aktion: () => Promise<unknown>): Promise<void> => {
      stand.current = loeschenBeginnt(stand.current, id);
      setAusgeblendet(stand.current.ausgeblendet);
      let fehler: unknown = null;
      try {
        await aktion();
      } catch (err) {
        fehler = err ?? new Error("Löschen fehlgeschlagen");
      }
      const r = loeschenFertig(stand.current, id, fehler === null);
      stand.current = r.stand;
      setAusgeblendet(r.stand.ausgeblendet);
      if (r.auffrischen) (nachherRef.current ?? router.refresh)();
      if (fehler !== null) throw fehler;
    },
    [router],
  );

  return { ausgeblendet, loeschen };
}
