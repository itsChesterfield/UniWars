"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/nav-icon";
import { browserWertLesen, browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { pdfPfad } from "@/lib/pdf-reader/fundstelle";

type Pdf = { id: string; name: string };
const LEER = "[]";

function idsLesen(roh: string): string[] {
  try {
    const wert: unknown = JSON.parse(roh);
    return Array.isArray(wert) ? wert.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function PdfNotch({ userId, aktuell, verfuegbar }: { userId: string; aktuell: Pdf; verfuegbar: Pdf[] }) {
  const schluessel = `uniwars-offene-pdfs-v1:${userId}`;
  const roh = useBrowserWert(schluessel, LEER);
  useEffect(() => {
    // Direkt aus dem Speicher lesen: beim ersten Rendern nach dem Neuladen ist `roh` noch der leere Standard,
    // sonst überschreibt das die Liste und die anderen Reiter gehen verloren
    const ids = idsLesen(browserWertLesen(schluessel) ?? LEER);
    if (!ids.includes(aktuell.id)) {
      browserWertSchreiben(schluessel, JSON.stringify([...ids.slice(-9), aktuell.id]));
    }
  }, [schluessel, aktuell.id, roh]);

  // Zu viele Reiter scrollen seitlich: der offene bleibt im Blick
  const leiste = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = leiste.current;
    const an = nav?.querySelector<HTMLElement>(".pdf-offen.an");
    if (!nav || !an) return;
    if (an.offsetLeft + an.offsetWidth > nav.scrollLeft + nav.clientWidth || an.offsetLeft < nav.scrollLeft) {
      nav.scrollLeft = an.offsetLeft + an.offsetWidth - nav.clientWidth;
    }
  }, [aktuell.id, roh]);
  const nachId = new Map(verfuegbar.map((pdf) => [pdf.id, pdf]));
  const pdfs = idsLesen(roh).flatMap((id) => {
    const pdf = nachId.get(id);
    return pdf ? [pdf] : [];
  });
  // Nur eine PDF offen: der Name; mehrere: Reiter, beides in der Leiste des Readers (eine Zeile, FEA-154)
  if (pdfs.length < 2) {
    return (
      <span className="pdf-name" title={aktuell.name}>
        {aktuell.name}
      </span>
    );
  }

  return (
    <nav ref={leiste} className="pdf-offene" aria-label="Offene PDFs">
      {pdfs.map((pdf) => (
        <div className={`pdf-offen${pdf.id === aktuell.id ? " an" : ""}`} key={pdf.id}>
          <Link href={pdfPfad(pdf.id)} aria-current={pdf.id === aktuell.id ? "page" : undefined} title={pdf.name} prefetch={false}>
            {pdf.name}
          </Link>
          {pdf.id !== aktuell.id && (
            <button type="button" className="pdf-offen-zu" aria-label={`${pdf.name} schließen`}
              onClick={() => browserWertSchreiben(schluessel, JSON.stringify(idsLesen(roh).filter((id) => id !== pdf.id)))}>
              <Icon name="schliessen" groesse={12} />
            </button>
          )}
        </div>
      ))}
    </nav>
  );
}
