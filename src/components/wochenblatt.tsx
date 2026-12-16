"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { Icon } from "@/components/nav-icon";
import { track, fehlerMelden } from "@/lib/analytics";
import { WOCHENTAGE_KURZ, type Sitzung } from "@/lib/fortschritt";
import { montagVor, stundenText, wocheVon, wochenSatz, wochenSpanne, type Woche } from "@/lib/wochenblatt";

const keinAbo = () => () => {};

/**
 * Fortschritt „die Woche auf einem Blatt“ (Aufgabe 14): Stunden, ein Satz, Tagessäulen und drei Zahlen.
 * Wechsel zwischen dieser und der letzten Woche; die Säulen wachsen dabei wie „Gold füllt sich“.
 * „Als Bild teilen“ zeichnet das Blatt in ein Bild und teilt es (oder lädt es herunter).
 */
export function Wochenblatt({ sitzungen }: { sitzungen: Sitzung[] }) {
  // Wochen gelten in der Ortszeit: erst im Browser rechnen, damit Server- und Browser-HTML gleich sind
  const imBrowser = useSyncExternalStore(keinAbo, () => true, () => false);
  const [zurueck, setZurueck] = useState(0);
  const [teilt, setTeilt] = useState(false);
  if (!imBrowser) return <section className="wb" aria-label="Die Woche auf einem Blatt" />;

  const jetzt = new Date();
  const woche = wocheVon(sitzungen, montagVor(jetzt, zurueck));
  const davor = wocheVon(sitzungen, montagVor(jetzt, zurueck + 1));
  // Beste frühere Woche der letzten zwölf Wochen vor der gezeigten
  const besteFrueher = Math.max(0, ...Array.from({ length: 12 }, (_, i) => wocheVon(sitzungen, montagVor(jetzt, zurueck + 1 + i)).minuten));
  const satz = wochenSatz(woche, davor, besteFrueher);
  const hoechster = Math.max(...woche.tage, 1);
  const heute = zurueck === 0 ? (jetzt.getDay() + 6) % 7 : -1;

  async function teilen() {
    setTeilt(true);
    try {
      const blob = await blattAlsBild(woche, satz);
      const name = `UniVerse-Woche-${woche.montag.toISOString().slice(0, 10)}.png`;
      const datei = new File([blob], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [datei] })) {
        await navigator.share({ files: [datei], title: "Meine Woche in UniVerse" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      track("wochenblatt_geteilt", { woche: zurueck === 0 ? "diese" : "letzte" });
    } catch (err) {
      // Abbrechen im Teilen-Dialog ist kein Fehler
      if (!(err instanceof DOMException && err.name === "AbortError")) fehlerMelden(err, { ort: "wochenblatt_teilen" });
    } finally {
      setTeilt(false);
    }
  }

  return (
    <section className="wb" aria-labelledby="wb-titel">
      <div className="wb-leiste">
        <h2 id="wb-titel" className="abschnitt-titel">
          Die Woche auf einem Blatt
        </h2>
        <div className="segment" role="group" aria-label="Woche wählen">
          <button type="button" aria-pressed={zurueck === 0} onClick={() => setZurueck(0)}>
            Diese Woche
          </button>
          <button type="button" aria-pressed={zurueck === 1} onClick={() => setZurueck(1)}>
            Letzte Woche
          </button>
        </div>
        <button type="button" className="knopf neben klein" onClick={() => void teilen()} disabled={teilt} aria-busy={teilt}>
          <Icon name="herunterladen" groesse={16} />
          Als Bild teilen
        </button>
      </div>

      <div className="wb-blatt" key={zurueck}>
        <div className="wb-kopf">
          <span>{wochenSpanne(woche.montag)}</span>
          <span className="wb-marke">
            <span>Uni</span>Verse
          </span>
        </div>
        <p className="wb-stunden">
          {stundenText(woche.minuten)
            .split(" ")
            .map((teil, i) => (i % 2 === 0 ? <span key={i} className="zahl">{i ? ` ${teil}` : teil}</span> : <span key={i} className="wb-einheit"> {teil}</span>))}
        </p>
        <p className="wb-satz">{satz}</p>
        <ol className="wb-tage" aria-label="Lernzeit je Tag">
          {woche.tage.map((m, i) => (
            <li key={i} className={`${m === hoechster && m > 0 ? "hoch" : ""}${i === heute ? " heute" : ""}`} aria-label={`${WOCHENTAGE_KURZ[i]}: ${stundenText(m)}`}>
              <span className="wb-saeule" aria-hidden="true">
                <i style={{ "--wert": m / hoechster, "--i": i } as CSSProperties} />
              </span>
              <span className="wb-tag" aria-hidden="true">
                {WOCHENTAGE_KURZ[i]}
              </span>
            </li>
          ))}
        </ol>
        <dl className="wb-zahlen">
          <div>
            <dt>Fokusrunden</dt>
            <dd className="zahl">{woche.runden}</dd>
          </div>
          <div>
            <dt>Tage mit Lernzeit</dt>
            <dd className="zahl">{woche.lerntage}</dd>
          </div>
          <div>
            <dt>Fächer</dt>
            <dd className="zahl">{woche.faecher}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/** Zeichnet das Blatt mit den Farben und Schriften des aktuellen Designs in ein Bild (1080 × 1080) */
async function blattAlsBild(w: Woche, satz: string): Promise<Blob> {
  const css = getComputedStyle(document.querySelector(".wb-blatt") ?? document.documentElement);
  const farbe = (name: string, ersatz: string) => css.getPropertyValue(name).trim() || ersatz;
  const schrift = getComputedStyle(document.body).fontFamily;
  const mono = getComputedStyle(document.querySelector(".wb-stunden .zahl") ?? document.body).fontFamily;
  await document.fonts.ready;
  const g = 1080;
  const c = document.createElement("canvas");
  c.width = g;
  c.height = g;
  const x = c.getContext("2d");
  if (!x) throw new Error("Kein Zeichenkontext");
  x.fillStyle = farbe("--flaeche", "#0e1013");
  x.fillRect(0, 0, g, g);
  const rand = 96;
  x.fillStyle = farbe("--text-2", "#a8acb3");
  x.font = `400 34px ${schrift}`;
  x.textBaseline = "top";
  x.fillText(wochenSpanne(w.montag), rand, rand);
  x.textAlign = "right";
  x.font = `650 34px ${schrift}`;
  x.fillStyle = farbe("--text", "#ededef");
  const verse = "Verse";
  x.fillText(verse, g - rand, rand);
  x.fillStyle = farbe("--akzent-text", "#ebc575");
  x.fillText("Uni", g - rand - x.measureText(verse).width, rand);
  x.textAlign = "left";
  x.fillStyle = farbe("--text", "#ededef");
  // „14 h 30 min“: Zahlen groß, Einheiten klein daneben
  let links = rand - 6;
  stundenText(w.minuten)
    .split(" ")
    .forEach((teil, i) => {
      const zahl = i % 2 === 0;
      x.font = zahl ? `500 168px ${mono}` : `500 72px ${schrift}`;
      x.fillStyle = zahl ? farbe("--text", "#ededef") : farbe("--text-2", "#a8acb3");
      x.fillText(teil, links + (zahl && i ? 24 : 0), zahl ? 200 : 280);
      links += x.measureText(teil).width + (zahl ? 16 : 0) + (zahl && i ? 24 : 0);
    });
  x.fillStyle = farbe("--text-2", "#a8acb3");
  x.font = `400 40px ${schrift}`;
  x.fillText(satz, rand, 400);
  // Tagessäulen
  const unten = 820;
  const hoehe = 300;
  const breite = (g - 2 * rand) / 7;
  const hoechster = Math.max(...w.tage, 1);
  w.tage.forEach((m, i) => {
    const h = Math.max(6, (m / hoechster) * hoehe);
    x.fillStyle = m === hoechster && m > 0 ? farbe("--akzent", "#e8be6a") : m > 0 ? farbe("--linie-2", "#333") : farbe("--linie", "#222");
    x.beginPath();
    x.roundRect(rand + i * breite + 14, unten - h, breite - 28, h, 10);
    x.fill();
    x.fillStyle = farbe("--text-3", "#8a8f98");
    x.font = `400 28px ${schrift}`;
    x.textAlign = "center";
    x.fillText(WOCHENTAGE_KURZ[i], rand + i * breite + breite / 2, unten + 20);
  });
  x.textAlign = "left";
  const zahlen: [string, number][] = [
    ["Fokusrunden", w.runden],
    ["Tage mit Lernzeit", w.lerntage],
    ["Fächer", w.faecher],
  ];
  zahlen.forEach(([name, wert], i) => {
    const sx = rand + i * ((g - 2 * rand) / 3);
    x.fillStyle = farbe("--text", "#ededef");
    x.font = `600 56px ${mono}`;
    x.fillText(String(wert), sx, 900);
    x.fillStyle = farbe("--text-3", "#8a8f98");
    x.font = `400 26px ${schrift}`;
    x.fillText(name, sx, 968);
  });
  return new Promise((ok, fehler) => c.toBlob((b) => (b ? ok(b) : fehler(new Error("Bild leer"))), "image/png"));
}
