import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufgabe } from "./aufgabe.ts";
import { fachUebersicht, gewichtungLesen, naechsteAbgabeOderPruefung, offeneGewichtung, prozentText } from "./gewichtung.ts";

const jetzt = new Date("2026-12-11T11:00:00Z"); // Fr 12:00 Berlin

function aufgabe(teil: Partial<Aufgabe>): Aufgabe {
  return {
    quelle: "deadline", id: "x", art: "ABGABE", titel: "Abgabe", fachId: "f", fertigBis: null, selbstBis: null,
    bearbeitungVon: null, bearbeitungBis: null, zeitschaetzungMin: null, wichtigkeit: "MITTEL",
    unteraufgaben: { gesamt: 0, erledigt: 0 }, gewichtung: null, note: null, noteId: null,
    erstelltAm: "2026-12-01T08:00:00Z", erledigt: false, erledigtAm: null, istUnteraufgabe: false,
    raum: null, dauerMinuten: null, wiederholRegel: null, deadlineTyp: "ABGABE", ...teil,
  };
}

test("gewichtungLesen: Prozent mit Komma, leer, Unsinn", () => {
  assert.equal(gewichtungLesen("40"), 40);
  assert.equal(gewichtungLesen(" 12,5 % "), 12.5);
  assert.equal(gewichtungLesen(""), null);
  assert.equal(gewichtungLesen("0"), 0);
  assert.equal(gewichtungLesen("101"), "fehler");
  assert.equal(gewichtungLesen("-5"), "fehler");
  assert.equal(gewichtungLesen("vierzig"), "fehler");
  assert.equal(prozentText(12.5), "12,5 %");
});

test("offene Gewichtung: Rest bis 100, nie negativ", () => {
  assert.equal(offeneGewichtung([60, 25]), 15);
  assert.equal(offeneGewichtung([]), 100);
  assert.equal(offeneGewichtung([70, 40]), 0);
});

test("Fach-Übersicht: nur Abgaben und Prüfungen des Fachs, offene nach Termin, Schnitt und offene Gewichtung", () => {
  const aufgaben = [
    aufgabe({ id: "k", art: "PRUEFUNG", quelle: "pruefung", titel: "Klausur", fertigBis: "2027-02-10T09:00:00Z", gewichtung: 60 }),
    aufgabe({ id: "h", titel: "Hausarbeit", fertigBis: "2027-01-20T22:59:00Z", gewichtung: 40 }),
    aufgabe({ id: "t", titel: "Testat", fertigBis: "2026-11-20T10:00:00Z", gewichtung: 10, note: 2.0, erledigt: true }),
    aufgabe({ id: "u", titel: "Literatur", fertigBis: "2026-12-20T10:00:00Z", istUnteraufgabe: true }),
    aufgabe({ id: "a", art: "AUFGABE", quelle: "todo", titel: "Lesen" }),
    aufgabe({ id: "m", titel: "Andere", fachId: "g", fertigBis: "2026-12-12T10:00:00Z" }),
  ];
  const noten = [
    { fach_id: "f", wert: null, gewicht: 60 },
    { fach_id: "f", wert: null, gewicht: 40 },
    { fach_id: "f", wert: 2.0, gewicht: 10 },
    { fach_id: "g", wert: 1.0, gewicht: 100 },
  ];
  const u = fachUebersicht(aufgaben, noten, "f", jetzt);
  assert.deepEqual(u.zeilen.map((z) => z.titel), ["Hausarbeit", "Klausur", "Testat"]);
  assert.equal(u.zeilen[0].nochTage, 40);
  assert.equal(u.zeilen[1].nochTage, 61, "Beispiel aus Konzept 7.5");
  assert.equal(u.zeilen[2].nochTage, -21);
  assert.equal(u.schnitt, 2.0);
  assert.equal(u.offen, 0);
});

test("Countdown-Karte: nächste offene Abgabe oder Prüfung, nicht vorbei, keine Aufgabe", () => {
  const aufgaben = [
    aufgabe({ id: "alt", fertigBis: "2026-12-10T10:00:00Z" }),
    aufgabe({ id: "todo", art: "AUFGABE", quelle: "todo", fertigBis: "2026-12-12T10:00:00Z" }),
    aufgabe({ id: "spaet", fertigBis: "2027-01-20T10:00:00Z" }),
    aufgabe({ id: "bald", art: "PRUEFUNG", quelle: "pruefung", fertigBis: "2026-12-18T10:00:00Z" }),
    aufgabe({ id: "fertig", fertigBis: "2026-12-12T10:00:00Z", erledigt: true }),
  ];
  assert.equal(naechsteAbgabeOderPruefung(aufgaben, jetzt)?.id, "bald");
  assert.equal(naechsteAbgabeOderPruefung([], jetzt), null);
});
