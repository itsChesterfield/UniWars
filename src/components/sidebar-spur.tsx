"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createClient } from "@/lib/supabase/client";
import { useChatUngelesen } from "@/components/chat/chat-punkt";
import { useTimerZustand } from "@/lib/work-station/timer-store";
import { SPUR_VOLL, spurAnteil, spurText, timerAnteil } from "@/lib/spur";

/** Fällige Karten und offene Hauptfristen der nächsten 7 Tage (überfällige eingeschlossen) für die Spur der Seitenleiste (Aufgabe 16b). */
export function useSpurDaten(): { karten: number; fristen: number } {
  const [daten, setDaten] = useState({ karten: 0, fristen: 0 });
  useEffect(() => {
    const supabase = createClient();
    let aktiv = true;
    const laden = async () => {
      const jetzt = new Date();
      const woche = new Date(jetzt.getTime() + 7 * 86_400_000);
      const [karten, fristen] = await Promise.all([
        supabase.from("kk_karte").select("id", { count: "exact", head: true }).lte("naechste_abfrage", jetzt.toISOString()),
        // Nur Hauptfristen wie im Hub: Unteraufgaben (zu einer Frist, Aufgabe oder Prüfung) zählen nicht doppelt
        supabase
          .from("deadline")
          .select("id", { count: "exact", head: true })
          .eq("erledigt", false)
          .is("parent_deadline_id", null)
          .is("todo_id", null)
          .is("pruefung_id", null)
          .lte("faellig_am", woche.toISOString()),
      ]);
      if (!aktiv) return;
      // Bei einem Fehler bleibt die Spur, wie sie war; sie ist nur ein Hinweis
      setDaten((alt) => ({
        karten: karten.error ? alt.karten : (karten.count ?? 0),
        fristen: fristen.error ? alt.fristen : (fristen.count ?? 0),
      }));
    };
    void laden();
    const neu = () => {
      if (document.visibilityState === "visible") void laden();
    };
    document.addEventListener("visibilitychange", neu);
    const intervall = window.setInterval(neu, 120_000);
    return () => {
      aktiv = false;
      document.removeEventListener("visibilitychange", neu);
      window.clearInterval(intervall);
    };
  }, []);
  return daten;
}

/**
 * Linie unter dem Symbol: Länge = wie viel ansteht (DESIGN.md Abschnitt 4). Die Leiste ist immer da, damit alle
 * Register gleich hoch stehen; der Text geht an Screenreader, die Linie selbst ist Schmuck.
 */
export function Spur({ anteil, text }: { anteil: number; text?: string }) {
  return (
    <>
      <span className="spur" aria-hidden style={{ "--spur": anteil } as CSSProperties} />
      {text ? <span className="sr-only">, {text}</span> : null}
    </>
  );
}

/** Eigene kleine Bauteile: Der Timer tickt jede Sekunde, so rendert nur die Spur neu, nicht die ganze Leiste */
export function TimerSpur() {
  const a = timerAnteil(useTimerZustand());
  return <Spur anteil={a} text={a > 0 ? "Fokus-Timer läuft" : undefined} />;
}

export function ChatSpur() {
  const n = useChatUngelesen();
  return <Spur anteil={spurAnteil(n, SPUR_VOLL.chat)} text={spurText("chat", n)} />;
}
