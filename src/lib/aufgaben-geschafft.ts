/**
 * „Heute geschafft“ auf der Aufgabenseite (Aufgabe 14): Was in dieser Sitzung abgehakt wurde, fliegt hierher.
 * Kleiner Speicher im Browser, damit Deadlines und To-dos (zwei Listen) eine gemeinsame Ablage haben.
 */
import { useSyncExternalStore } from "react";

export type Geschafft = { schluessel: string; titel: string; meta: string; wiederOeffnen: () => void };

let liste: Geschafft[] = [];
const hoerer = new Set<() => void>();
const melden = () => hoerer.forEach((h) => h());

export function geschafftAblegen(g: Geschafft) {
  liste = [g, ...liste.filter((x) => x.schluessel !== g.schluessel)];
  melden();
}

export function geschafftEntfernen(schluessel: string) {
  liste = liste.filter((x) => x.schluessel !== schluessel);
  melden();
}

const abonnieren = (h: () => void) => {
  hoerer.add(h);
  return () => hoerer.delete(h);
};
const LEER: Geschafft[] = [];

export function useGeschafft(): Geschafft[] {
  return useSyncExternalStore(abonnieren, () => liste, () => LEER);
}

/** Id des Ablageziels, damit die Listen es finden, ohne es zu kennen */
export const GESCHAFFT_ZIEL = "aufgaben-geschafft-ziel";
/** Pause nach dem Abhaken, in der die Zeile durchgestrichen stehen bleibt (Konzept: 700 ms) */
export const LIEGEN_MS = 700;
