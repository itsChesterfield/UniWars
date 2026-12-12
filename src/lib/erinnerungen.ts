/**
 * Erinnerungen in der App (Paket 6, Konzept 7.3 und 7.4). Reine Funktion mit allen Regeln, getestet in erinnerungen.test.ts.
 * Die Cron-Funktion `public.erinnerungen_erzeugen` (Migration 20261211093946) rechnet dieselben Regeln in SQL;
 * Anlass und Text müssen hier und dort gleich sein, der pgTAP-Test prüft dieselben Fälle.
 *
 * Alle Tage zählen als Kalendertage in Europe/Berlin.
 * - Abgabe und Prüfung: 14, 7, 3 und 1 Tag vorher und am Tag der eigenen Deadline („selbst bis“)
 * - Inbox: alle 2 Tage, solange Aufgaben in der Inbox liegen
 * - Note fehlt: 2 Wochen nach dem Termin, danach wöchentlich, bis sie eingetragen ist
 */
import { ART_NAMEN, type Aufgabe, type AufgabeQuelle } from "./aufgabe.ts";
import { istInInbox } from "./aufgabe-regeln.ts";
import { berlinDatum, berlinTageZwischen } from "./zeit.ts";

export const ERINNERUNG_TAGE = [14, 7, 3, 1] as const;
export const INBOX_ABSTAND_TAGE = 2;
export const NOTE_ERSTE_NACHFRAGE_TAGE = 14;
export const NOTE_ABSTAND_TAGE = 7;

export type Erinnerung = {
  /** Eindeutig je Bezug (zusammen mit refId): wiederholte Läufe legen nichts doppelt an */
  anlass: string;
  refQuelle: AufgabeQuelle | null;
  refId: string | null;
  text: string;
};

const istGross = (a: Aufgabe) => !a.istUnteraufgabe && (a.art === "ABGABE" || a.art === "PRUEFUNG");

function fristText(a: Aufgabe, tage: number) {
  const art = ART_NAMEN[a.art];
  return tage === 1 ? `${a.titel}: ${art} morgen` : `${a.titel}: ${art} in ${tage} Tagen`;
}

export function inboxText(anzahl: number) {
  return anzahl === 1 ? "1 Aufgabe wartet in der Inbox" : `${anzahl} Aufgaben warten in der Inbox`;
}

/**
 * Was jetzt fällig ist. letzteInbox: Zeitpunkt der letzten Inbox-Erinnerung (null: noch nie).
 * Liefert auch Erinnerungen, die es schon gibt; das Anlegen verwirft sie über den Anlass.
 */
export function erinnerungenFaellig(aufgaben: readonly Aufgabe[], jetzt: Date, letzteInbox: string | null = null): Erinnerung[] {
  const heute = berlinDatum(jetzt);
  const liste: Erinnerung[] = [];

  for (const a of aufgaben) {
    if (!istGross(a) || !a.fertigBis) continue;
    const termin = new Date(a.fertigBis);
    const tag = berlinDatum(termin);
    const bis = berlinTageZwischen(jetzt, termin);

    if (!a.erledigt) {
      if ((ERINNERUNG_TAGE as readonly number[]).includes(bis)) {
        liste.push({ anlass: `frist-${bis}-${tag}`, refQuelle: a.quelle, refId: a.id, text: fristText(a, bis) });
      }
      if (a.selbstBis && berlinDatum(new Date(a.selbstBis)) === heute) {
        liste.push({ anlass: `selbst-${heute}`, refQuelle: a.quelle, refId: a.id, text: `${a.titel}: heute ist deine eigene Deadline` });
      }
    }

    // Note fehlt: nur wenn es eine leere Note gibt (Abgabe ohne Gewichtung zählt nicht)
    const seit = -bis;
    if (a.noteId && a.note === null && seit >= NOTE_ERSTE_NACHFRAGE_TAGE && (seit - NOTE_ERSTE_NACHFRAGE_TAGE) % NOTE_ABSTAND_TAGE === 0) {
      liste.push({ anlass: `note-${seit}-${tag}`, refQuelle: a.quelle, refId: a.id, text: `Note für ${a.titel} eintragen?` });
    }
  }

  const inbox = aufgaben.filter((a) => istInInbox(a, jetzt)).length;
  if (inbox > 0 && (letzteInbox === null || berlinTageZwischen(new Date(letzteInbox), jetzt) >= INBOX_ABSTAND_TAGE)) {
    liste.push({ anlass: `inbox-${heute}`, refQuelle: null, refId: null, text: inboxText(inbox) });
  }
  return liste;
}

/** Wohin eine Benachrichtigung führt: Inbox, Noten oder die Aufgabe selbst. */
export function erinnerungZiel(b: { anlass?: string | null; ref_id: string | null; ref_typ?: string | null }): string | null {
  if (b.anlass?.startsWith("inbox-")) return "/aufgaben?ansicht=inbox";
  if (b.anlass?.startsWith("note-")) return "/noten";
  if (!b.ref_id) return null;
  const typ = b.ref_typ === "pruefung" || b.ref_typ === "todo" ? b.ref_typ : "deadline";
  return `/aufgaben?detail=${typ}:${b.ref_id}`;
}

/**
 * „Nach dem Termin“ (Konzept 7.4): offene Abgaben und Prüfungen, deren Termin vorbei ist und zu denen
 * für genau diesen Termin noch nicht gefragt wurde. Ältere als 14 Tage nicht mehr, damit nach dem Einführen
 * keine Liste alter Fälle aufgeht. Älteste zuerst.
 */
export const NACH_TERMIN_HOECHSTENS_TAGE = 14;

export function nachTerminOffen<A extends Aufgabe & { nachgefragtFuer?: string | null }>(aufgaben: readonly A[], jetzt: Date): A[] {
  return aufgaben
    .filter((a) => {
      if (!istGross(a) || a.erledigt || !a.fertigBis) return false;
      const ende = Date.parse(a.fertigBis) + (a.art === "PRUEFUNG" ? (a.dauerMinuten ?? 0) * 60_000 : 0);
      if (ende > jetzt.getTime()) return false;
      if (berlinTageZwischen(new Date(a.fertigBis), jetzt) > NACH_TERMIN_HOECHSTENS_TAGE) return false;
      return !a.nachgefragtFuer || Date.parse(a.nachgefragtFuer) !== Date.parse(a.fertigBis);
    })
    .sort((x, y) => Date.parse(x.fertigBis as string) - Date.parse(y.fertigBis as string));
}
