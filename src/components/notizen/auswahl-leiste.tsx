"use client";

/**
 * Auswahl-Leiste unter markiertem Text (Aufgabe 17, Schritt 7, Brett Entwurf6Notizen): Markieren als Unterstrich
 * in der Fachfarbe, Karte daraus (ohne KI, mit Rückgängig am Ort, 7 s), Erklären über UniVerse Studio.
 */
import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { karteAusAuswahl } from "@/app/(hubs)/notizen/actions";
import { karteLoeschen } from "@/app/(hubs)/karteikarten/actions";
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
