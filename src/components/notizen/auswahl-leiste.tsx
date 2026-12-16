"use client";

/**
 * Auswahl-Leiste unter markiertem Text (Aufgabe 17, Schritt 7, Brett Entwurf6Notizen): Markieren als Unterstrich
 * in der Fachfarbe, Karte daraus (ohne KI, mit Rückgängig am Ort, 7 s), Erklären über UniVerse Studio.
 */
import { useEffect, useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { karteAusAuswahl, kartenAusNotizMarkierungen } from "@/app/(hubs)/notizen/actions";
import { karteLoeschen } from "@/app/(hubs)/karteikarten/actions";
import { meldung } from "@/components/meldung";
import { studioOeffnen } from "@/lib/ki/studio-kontext";
import { fehlerMelden, track } from "@/lib/analytics";

/** Mausdruck nimmt die Auswahl nicht weg */
const halten = (e: React.MouseEvent) => e.preventDefault();

type Satz = { text: string; karteId: string | null };

export function AuswahlLeiste({ editor, notizId }: { editor: Editor; notizId?: string }) {
  const [satz, setSatz] = useState<Satz | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const zurueck = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!satz) return;
    zurueck.current?.focus({ preventScroll: true });
    const id = window.setTimeout(() => setSatz(null), 7000);
    return () => window.clearTimeout(id);
  }, [satz]);

  const auswahl = () => {
    const { from, to } = editor.state.selection;
    return editor.state.doc.textBetween(from, to, " ").trim();
  };

  async function karte() {
    const text = auswahl();
    if (!notizId || !text || laeuft) return;
    setLaeuft(true);
    try {
      const r = await karteAusAuswahl(notizId, text);
      track("notiz_karte_aus_auswahl", { zeichen: text.length });
      setSatz({ text: `Karte aus der Auswahl angelegt, im Stapel ${r.stapelName}.`, karteId: r.karteId });
    } catch (err) {
      fehlerMelden(err, { ort: "notiz_karte_aus_auswahl" });
      setSatz({ text: "Die Karte wurde nicht angelegt. Bitte versuch es noch einmal.", karteId: null });
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <>
      <BubbleMenu editor={editor} options={{ placement: "bottom", offset: 8 }} className="al-leiste" aria-label="Auswahl">
        <button
          type="button"
          className="al-knopf"
          aria-pressed={editor.isActive("highlight")}
          onMouseDown={halten}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
        >
          Markieren
        </button>
        {notizId && (
          <button type="button" className="al-knopf" onMouseDown={halten} onClick={() => void karte()} disabled={laeuft} aria-busy={laeuft}>
            Karte daraus
          </button>
        )}
        <button type="button" className="al-knopf" onMouseDown={halten} onClick={() => studioOeffnen(`Erklär mir diese Stelle aus meiner Notiz: ${auswahl()}`)}>
          Erklären
        </button>
      </BubbleMenu>
      {satz && (
        <div className="al-satz" role="status" aria-live="polite">
          <p>{satz.text}</p>
          {satz.karteId && (
            <button
              ref={zurueck}
              type="button"
              className="knopf leise klein"
              onClick={() => {
                const id = satz.karteId!;
                setSatz(null);
                karteLoeschen(id).catch((err) => fehlerMelden(err, { ort: "notiz_karte_rueckgaengig" }));
              }}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** Zusammenhängend markierter Text als je ein Eintrag (Absätze trennen) */
function markierteStellen(editor: Editor): string[] {
  const stellen: string[] = [];
  let aktuell = "";
  let offen = false;
  editor.state.doc.descendants((knoten) => {
    if (knoten.isBlock && offen) {
      if (aktuell.trim()) stellen.push(aktuell.trim());
      aktuell = "";
      offen = false;
    }
    if (!knoten.isText) return;
    const markiert = knoten.marks.some((m) => m.type.name === "highlight");
    if (markiert) {
      aktuell += knoten.text ?? "";
      offen = true;
    } else if (offen) {
      if (aktuell.trim()) stellen.push(aktuell.trim());
      aktuell = "";
      offen = false;
    }
  });
  if (offen && aktuell.trim()) stellen.push(aktuell.trim());
  return stellen;
}

/**
 * FEA-175: Sammelaktion „Karten aus Markierungen“ wie im PDF Reader. Eine Karte je markierter Stelle,
 * ohne KI, doppelte entstehen nicht; Satz unten mit Rückgängig am Ort (7 s). Ab zwei Markierungen (FEA-189).
 */
export function KartenAusMarkierungen({ editor, notizId }: { editor: Editor; notizId: string }) {
  const anzahl = useEditorState({ editor, selector: ({ editor: e }) => markierteStellen(e).length });
  const [satz, setSatz] = useState<{ text: string; karteIds: string[] } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const zurueck = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!satz) return;
    zurueck.current?.focus({ preventScroll: true });
    const id = window.setTimeout(() => setSatz(null), 7000);
    return () => window.clearTimeout(id);
  }, [satz]);

  async function anlegen() {
    if (laeuft) return;
    setLaeuft(true);
    try {
      const r = await kartenAusNotizMarkierungen(notizId, markierteStellen(editor));
      const n = r.karteIds.length;
      track("notiz_karten_aus_markierungen", { anzahl: n });
      setSatz({
        text: n === 0 ? "Zu allen Markierungen gibt es schon Karten." : `${n === 1 ? "1 Karte" : `${n} Karten`} im Stapel ${r.stapelName} angelegt.`,
        karteIds: r.karteIds,
      });
    } catch (err) {
      fehlerMelden(err, { ort: "notiz_karten_aus_markierungen" });
      meldung("Die Karten ließen sich nicht anlegen.", "fehler", () => anlegen());
    } finally {
      setLaeuft(false);
    }
  }

  // FEA-189: Für eine einzelne Stelle reicht die Schnellwahl unter der Auswahl. Die Sammelaktion
  // erscheint erst ab zwei Markierungen, dann spart sie wirklich Klicks.
  return (
    <>
      {anzahl >= 2 && (
        <button
          type="button"
          className="knopf leise klein nk-karten"
          onClick={() => void anlegen()}
          disabled={laeuft}
          aria-busy={laeuft}
          title={`Aus ${anzahl} Markierungen Karten anlegen, doppelte entstehen nicht`}
        >
          Karten aus {anzahl} Markierungen
        </button>
      )}
      {satz && (
        <div className="al-satz" role="status" aria-live="polite">
          <p>{satz.text}</p>
          {satz.karteIds.length > 0 && (
            <button
              ref={zurueck}
              type="button"
              className="knopf leise klein"
              onClick={() => {
                const ids = satz.karteIds;
                setSatz(null);
                Promise.all(ids.map((id) => karteLoeschen(id))).catch((err) => fehlerMelden(err, { ort: "notiz_karten_rueckgaengig" }));
              }}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
    </>
  );
}

