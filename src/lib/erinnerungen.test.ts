import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufgabe } from "./aufgabe.ts";
import { erinnerungenFaellig, erinnerungZiel, inboxText, nachTerminOffen } from "./erinnerungen.ts";

function aufgabe(teil: Partial<Aufgabe> & { nachgefragtFuer?: string | null }): Aufgabe & { nachgefragtFuer?: string | null } {
  return {
    quelle: "deadline", id: "a", art: "ABGABE", titel: "Hausarbeit", fachId: "f", fertigBis: null, selbstBis: null,
    bearbeitungVon: "2026-12-01", bearbeitungBis: "2026-12-20", zeitschaetzungMin: null, wichtigkeit: "MITTEL",
    unteraufgaben: { gesamt: 0, erledigt: 0 }, gewichtung: null, note: null, noteId: null,
    erstelltAm: "2026-12-01T08:00:00Z", erledigt: false, erledigtAm: null, istUnteraufgabe: false,
    raum: null, dauerMinuten: null, wiederholRegel: null, deadlineTyp: "ABGABE", ...teil,
  };
}

const anlaesse = (a: Aufgabe[], jetzt: string, letzte: string | null = null) => erinnerungenFaellig(a, new Date(jetzt), letzte).map((e) => e.anlass);

test("Abgabe: genau 14, 7, 3 und 1 Tag vorher, Kalendertage in Berlin", () => {
  // Abgabe Mo 4.1.2027 23:59 Berlin (22:59Z); Monatswechsel und Jahreswechsel liegen dazwischen
  const a = [aufgabe({ fertigBis: "2027-01-04T22:59:00Z" })];
  assert.deepEqual(anlaesse(a, "2026-12-21T07:00:00Z"), ["frist-14-2027-01-04"]);
  assert.deepEqual(anlaesse(a, "2026-12-28T22:30:00Z"), ["frist-7-2027-01-04"], "23:30 Berlin am 28.12.");
  assert.deepEqual(anlaesse(a, "2026-12-28T23:30:00Z"), [], "00:30 Berlin am 29.12. sind es 6 Tage");
  assert.deepEqual(anlaesse(a, "2027-01-01T11:00:00Z"), ["frist-3-2027-01-04"]);
  assert.deepEqual(anlaesse(a, "2027-01-03T11:00:00Z"), ["frist-1-2027-01-04"]);
  assert.deepEqual(anlaesse(a, "2027-01-04T11:00:00Z"), [], "am Tag selbst keine Frist-Erinnerung");
  for (const tag of ["2026-12-22", "2026-12-25", "2026-12-30", "2027-01-02"]) assert.deepEqual(anlaesse(a, `${tag}T11:00:00Z`), [], tag);
});

test("Zeitumstellung: der Tag zählt in Berliner Ortszeit", () => {
  // Sommerzeit beginnt am 28.3.2027; Prüfung Mo 29.3.2027 09:00 Berlin = 07:00Z
  const p = [aufgabe({ quelle: "pruefung", art: "PRUEFUNG", titel: "Klausur", fertigBis: "2027-03-29T07:00:00Z", deadlineTyp: null })];
  assert.deepEqual(anlaesse(p, "2027-03-27T23:30:00Z"), ["frist-1-2027-03-29"], "00:30 Berlin am 28.3., vor der Umstellung");
  assert.deepEqual(anlaesse(p, "2027-03-28T21:59:00Z"), ["frist-1-2027-03-29"], "23:59 Berlin am 28.3., nach der Umstellung");
  assert.deepEqual(anlaesse(p, "2027-03-28T22:00:00Z"), [], "00:00 Berlin am 29.3.");
  // Winterzeit beginnt am 31.10.2027; Abgabe Mo 1.11.2027 12:00 Berlin = 11:00Z
  const w = [aufgabe({ fertigBis: "2027-11-01T11:00:00Z" })];
  assert.deepEqual(anlaesse(w, "2027-10-30T22:30:00Z"), ["frist-1-2027-11-01"], "00:30 Berlin am 31.10., noch Sommerzeit");
  assert.deepEqual(anlaesse(w, "2027-10-31T22:59:00Z"), ["frist-1-2027-11-01"], "23:59 Berlin am 31.10.");
});

test("Texte und Prüfung", () => {
  const [e7] = erinnerungenFaellig([aufgabe({ quelle: "pruefung", art: "PRUEFUNG", titel: "Klausur Analysis I", fertigBis: "2026-12-29T08:00:00Z" })], new Date("2026-12-22T08:00:00Z"));
  assert.deepEqual(e7, { anlass: "frist-7-2026-12-29", refQuelle: "pruefung", refId: "a", text: "Klausur Analysis I: Prüfung in 7 Tagen" });
  const [e1] = erinnerungenFaellig([aufgabe({ fertigBis: "2026-12-23T22:59:00Z" })], new Date("2026-12-22T08:00:00Z"));
  assert.equal(e1.text, "Hausarbeit: Abgabe morgen");
});

test("Erledigte, Unteraufgaben und normale Aufgaben bekommen keine Frist-Erinnerung", () => {
  const jetzt = "2026-12-22T08:00:00Z";
  const termin = "2026-12-29T08:00:00Z";
  assert.deepEqual(anlaesse([aufgabe({ fertigBis: termin, erledigt: true })], jetzt), []);
  assert.deepEqual(anlaesse([aufgabe({ fertigBis: termin, istUnteraufgabe: true })], jetzt), []);
  assert.deepEqual(anlaesse([aufgabe({ fertigBis: termin, art: "AUFGABE", quelle: "todo" })], jetzt), []);
});

test("Eigene Deadline: am Tag von „selbst bis“, auch wenn die Frist noch weit ist", () => {
  const a = [aufgabe({ fertigBis: "2027-01-20T22:59:00Z", selbstBis: "2027-01-10T17:00:00Z" })];
  assert.deepEqual(erinnerungenFaellig(a, new Date("2027-01-10T06:00:00Z")).map((e) => [e.anlass, e.text]), [["selbst-2027-01-10", "Hausarbeit: heute ist deine eigene Deadline"]]);
  assert.deepEqual(anlaesse(a, "2027-01-09T22:59:00Z"), [], "23:59 Berlin am Vortag");
  assert.deepEqual(anlaesse(a, "2027-01-09T23:00:00Z"), ["selbst-2027-01-10"], "00:00 Berlin");
});

test("Note fehlt: 14 Tage nach dem Termin, dann alle 7 Tage, bis sie eingetragen ist", () => {
  const termin = "2026-12-01T09:00:00Z";
  const leer = [aufgabe({ fertigBis: termin, erledigt: true, noteId: "n", note: null })];
  assert.deepEqual(anlaesse(leer, "2026-12-14T09:00:00Z"), [], "13 Tage");
  assert.deepEqual(anlaesse(leer, "2026-12-15T09:00:00Z"), ["note-14-2026-12-01"]);
  assert.deepEqual(anlaesse(leer, "2026-12-18T09:00:00Z"), []);
  assert.deepEqual(anlaesse(leer, "2026-12-22T09:00:00Z"), ["note-21-2026-12-01"]);
  assert.deepEqual(anlaesse(leer, "2027-01-05T09:00:00Z"), ["note-35-2026-12-01"], "über den Jahreswechsel");
  assert.equal(erinnerungenFaellig(leer, new Date("2026-12-15T09:00:00Z"))[0].text, "Note für Hausarbeit eintragen?");
  assert.deepEqual(anlaesse([aufgabe({ fertigBis: termin, noteId: "n", note: 2.3 })], "2026-12-15T09:00:00Z"), [], "eingetragen");
  assert.deepEqual(anlaesse([aufgabe({ fertigBis: termin, erledigt: true })], "2026-12-15T09:00:00Z"), [], "ohne Note (keine Gewichtung)");
  const pruefung = [aufgabe({ quelle: "pruefung", art: "PRUEFUNG", fertigBis: termin, erledigt: true, noteId: "n" })];
  assert.deepEqual(anlaesse(pruefung, "2026-12-15T09:00:00Z"), ["note-14-2026-12-01"], "Prüfung mit Ergebnis, aber ohne Note");
});

test("Inbox: alle 2 Tage, solange etwas drinliegt", () => {
  const inbox = [aufgabe({ art: "AUFGABE", quelle: "todo", fachId: null }), aufgabe({ id: "b", art: "AUFGABE", quelle: "todo", fertigBis: null })];
  const jetzt = "2026-12-11T09:00:00Z";
  assert.deepEqual(erinnerungenFaellig(inbox, new Date(jetzt)).map((e) => [e.anlass, e.text, e.refId]), [["inbox-2026-12-11", "2 Aufgaben warten in der Inbox", null]]);
  assert.deepEqual(anlaesse(inbox, jetzt, "2026-12-10T20:00:00Z"), [], "gestern");
  assert.deepEqual(anlaesse(inbox, jetzt, "2026-12-09T23:30:00Z"), [], "00:30 Berlin am 10.12., also gestern");
  assert.deepEqual(anlaesse(inbox, jetzt, "2026-12-09T22:30:00Z"), ["inbox-2026-12-11"], "23:30 Berlin am 9.12., also vorgestern");
  assert.deepEqual(anlaesse(inbox, jetzt, "2026-12-09T20:00:00Z"), ["inbox-2026-12-11"], "vorgestern");
  assert.deepEqual(anlaesse([aufgabe({})], jetzt), [], "leere Inbox");
  assert.equal(inboxText(1), "1 Aufgabe wartet in der Inbox");
});

test("Ziel einer Benachrichtigung", () => {
  assert.equal(erinnerungZiel({ anlass: "inbox-2026-12-11", ref_id: null }), "/aufgaben?ansicht=inbox");
  assert.equal(erinnerungZiel({ anlass: "note-14-2026-12-01", ref_id: "x", ref_typ: "pruefung" }), "/noten");
  assert.equal(erinnerungZiel({ anlass: "frist-7-2026-12-29", ref_id: "x", ref_typ: "pruefung" }), "/aufgaben?detail=pruefung:x");
  assert.equal(erinnerungZiel({ ref_id: "x" }), "/aufgaben?detail=deadline:x", "alte Hinweise ohne Typ sind Deadlines");
  assert.equal(erinnerungZiel({ ref_id: null }), null);
});

test("Nach dem Termin: einmal pro Termin, nur vorbei und höchstens 14 Tage alt, Prüfung erst nach ihrer Dauer", () => {
  const jetzt = new Date("2026-12-16T11:00:00Z");
  const liste = [
    aufgabe({ id: "vorbei", fertigBis: "2026-12-15T22:59:00Z" }),
    aufgabe({ id: "zukunft", fertigBis: "2026-12-17T22:59:00Z" }),
    aufgabe({ id: "gefragt", fertigBis: "2026-12-14T22:59:00Z", nachgefragtFuer: "2026-12-14T22:59:00Z" }),
    aufgabe({ id: "verschoben", fertigBis: "2026-12-14T10:00:00Z", nachgefragtFuer: "2026-12-10T10:00:00Z" }),
    aufgabe({ id: "alt", fertigBis: "2026-12-01T10:00:00Z" }),
    aufgabe({ id: "erledigt", fertigBis: "2026-12-15T10:00:00Z", erledigt: true }),
    aufgabe({ id: "laeuft", quelle: "pruefung", art: "PRUEFUNG", fertigBis: "2026-12-16T10:00:00Z", dauerMinuten: 90 }),
    aufgabe({ id: "geschrieben", quelle: "pruefung", art: "PRUEFUNG", fertigBis: "2026-12-16T09:00:00Z", dauerMinuten: 90 }),
  ];
  assert.deepEqual(nachTerminOffen(liste, jetzt).map((a) => a.id), ["verschoben", "vorbei", "geschrieben"]);
});

test("Inbox-Erinnerung zählt dieselben Berliner Kalendertage wie der Ordner", () => {
  const basis = { art: "AUFGABE", quelle: "todo", fachId: null } as const;
  const alt = aufgabe({ ...basis, fertigBis: "2026-12-09T22:59:00Z" });
  const abgelaufen = aufgabe({ ...basis, bearbeitungBis: "2026-12-09" });
  const grenze = aufgabe({ ...basis, fertigBis: "2026-12-09T23:00:00Z", bearbeitungBis: "2026-12-08" });
  const jetzt = new Date("2026-12-11T23:15:00Z");
  assert.deepEqual(erinnerungenFaellig([alt, abgelaufen], jetzt), []);
  assert.deepEqual(erinnerungenFaellig([alt, abgelaufen, grenze], jetzt).map((e) => e.text), ["1 Aufgabe wartet in der Inbox"]);
});
