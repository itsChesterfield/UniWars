/**
 * Gemeinsame Bewegung 2 „Es fliegt an seinen Platz“ (Aufgabe 14): steht für Ablegen und Erledigen.
 * Eine Kopie des Elements fliegt vom Ausgangsort zum Ziel, wird dabei kleiner und blendet aus;
 * das Ziel nimmt sie mit einem kurzen Nicken an (Klasse `angekommen`).
 *
 * Gleiche Dauer und Kurve überall: --dur-long plus 160 ms, Kurve --ease-out. Nur transform und opacity,
 * eigene Ebene über der Seite. Bei reduzierter Bewegung kein Flug: der Zustandswechsel am Ziel bleibt sichtbar.
 */
import { bewegungReduziert } from "@/lib/personalisierung-store";
import { ablegeZiel } from "./ablege-ziel";

export { ablegeZiel };

/** Flugdauer in ms aus den Token (--dur-long + 160 ms, also 480 ms) */
export function ablegeDauer(): number {
  if (typeof window === "undefined") return 480;
  const wert = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dur-long"));
  return (Number.isFinite(wert) ? wert : 320) + 160;
}

const KURVE = "cubic-bezier(0.22, 0.9, 0.24, 1)";

/** Das Ziel nickt kurz, wenn etwas angekommen ist (auch ohne Flug, als sichtbarer Zustandswechsel). */
export function angekommen(ziel: Element | null) {
  if (!ziel) return;
  ziel.classList.remove("angekommen");
  // Neustart der Animation erzwingen
  void (ziel as HTMLElement).offsetWidth;
  ziel.classList.add("angekommen");
  window.setTimeout(() => ziel.classList.remove("angekommen"), 700);
}

/**
 * Lässt `quelle` zu `ziel` fliegen. Gibt nach der Landung zurück; die Quelle selbst bleibt unberührt,
 * der Aufrufer entscheidet, wann sie aus der Liste verschwindet.
 */
export async function ablegen(quelle: Element | null, ziel: Element | null, { verzug = 0 } = {}): Promise<void> {
  if (!quelle || !ziel) return;
  if (bewegungReduziert()) {
    angekommen(ziel);
    return;
  }
  const von = quelle.getBoundingClientRect();
  const nach = ziel.getBoundingClientRect();
  if (von.width === 0 || nach.width === 0) {
    angekommen(ziel);
    return;
  }
  const kopie = quelle.cloneNode(true) as HTMLElement;
  kopie.removeAttribute("id");
  kopie.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
  kopie.setAttribute("aria-hidden", "true");
  kopie.inert = true;
  // Eigene Lage der Quelle (z. B. ein Menü mit position: fixed und left/top) gilt in der Ebene nicht mehr
  Object.assign(kopie.style, { position: "relative", inset: "auto", left: "0", top: "0", transform: "none", margin: "0", width: "100%", height: "100%", animation: "none" });
  const ebene = document.createElement("div");
  ebene.className = "bewegung-flug ablegen";
  ebene.setAttribute("aria-hidden", "true");
  Object.assign(ebene.style, { left: `${von.left}px`, top: `${von.top}px`, width: `${von.width}px`, height: `${von.height}px` });
  ebene.append(kopie);
  document.body.append(ebene);
  const { dx, dy, skala } = ablegeZiel(von, nach);
  const anim = ebene.animate(
    [
      { transform: "none", opacity: 1 },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.6}px) scale(${(1 + skala) / 2})`, opacity: 1, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(${skala})`, opacity: 0 },
    ],
    { duration: ablegeDauer(), delay: verzug, easing: KURVE, fill: "both" },
  );
  try {
    await anim.finished;
  } catch {
    // abgebrochen (Seite gewechselt)
  } finally {
    ebene.remove();
  }
  angekommen(ziel);
}
