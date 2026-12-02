"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/nav-icon";

/** Wartezustand, solange ein Quiz noch im Hintergrund erstellt wird (oder dabei gescheitert ist). */
export function QuizWarten({ titel, fehler }: { titel: string; fehler: string | null }) {
  const router = useRouter();

  // Solange es erstellt wird, alle 4 s neu laden – ist es fertig, zeigt die Seite das Quiz
  useEffect(() => {
    if (fehler) return;
    const id = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(id);
  }, [fehler, router]);

  return (
    <>
      <Link href="/karteikarten" className="knopf leise klein zurueck-link">
        <Icon name="pfeil-links" groesse={16} />
        Karteikarten
      </Link>
      <section className="qz-start">
        <h1>{titel}</h1>
        {fehler ? (
          <p className="formular-fehler" role="alert">
            {fehler}
          </p>
        ) : (
          <p className="qz-hinweis" role="status">
            UniVerse Studio schreibt gerade die Fragen. Das dauert meist unter einer Minute. Du kannst die Seite offen lassen oder später wiederkommen.
          </p>
        )}
      </section>
    </>
  );
}
