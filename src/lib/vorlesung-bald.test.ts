import { test } from "node:test";
import assert from "node:assert/strict";
import { berlinZeitpunkt, naechsteVorlesungen, type BaldReihe } from "./vorlesung-bald.ts";
import type { StatusAusnahme } from "./termin-status.ts";
import type { SemesterTermine } from "./semester.ts";

const keine: StatusAusnahme[] = [];
// Mittwoch, 09.12.2026 (Winterzeit, UTC+1)
const mathe: BaldReihe = { id: "e1", fach_id: "f1", tag: "MI", start_zeit: "10:00:00", raum: "A 101" };
const um = (iso: string) => new Date(iso);
const wise: SemesterTermine = {
  semester: "2026W",
  vorlesung_beginn: "2026-10-12",
  vorlesung_ende: "2027-02-05",
  pruefung_beginn: "2027-02-08",
  pruefung_ende: "2027-02-26",
  rueckmeldung_bis: null,
};

test("Berliner Uhrzeit als Zeitpunkt, Winter- und Sommerzeit", () => {
  assert.equal(berlinZeitpunkt("2026-12-09", "10:00:00").toISOString(), "2026-12-09T09:00:00.000Z");
  assert.equal(berlinZeitpunkt("2026-06-10", "10:00").toISOString(), "2026-06-10T08:00:00.000Z");
});

test("Berliner Uhrzeit an den Tagen der Zeitumstellung", () => {
  // 29.03.2026: um 2 Uhr auf 3 Uhr vor, danach UTC+2
  assert.equal(berlinZeitpunkt("2026-03-29", "10:00").toISOString(), "2026-03-29T08:00:00.000Z");
  assert.equal(berlinZeitpunkt("2026-03-29", "01:30").toISOString(), "2026-03-29T00:30:00.000Z");
  // 25.10.2026: um 3 Uhr auf 2 Uhr zurück, danach UTC+1
  assert.equal(berlinZeitpunkt("2026-10-25", "10:00").toISOString(), "2026-10-25T09:00:00.000Z");
});

test("Termin genau in 5 Minuten zählt, in 6 Minuten noch nicht", () => {
  const genau = naechsteVorlesungen([mathe], keine, um("2026-12-09T08:55:00Z"));
  assert.deepEqual(genau, [
    { eintragId: "e1", fachId: "f1", datum: "2026-12-09", beginn: um("2026-12-09T09:00:00Z"), raum: "A 101", ort: "PRAESENZ" },
  ]);
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2026-12-09T08:54:00Z")), []);
  assert.equal(naechsteVorlesungen([mathe], keine, um("2026-12-09T08:54:00Z"), 6).length, 1);
});

test("Beginn genau jetzt zählt, danach nicht mehr", () => {
  assert.equal(naechsteVorlesungen([mathe], keine, um("2026-12-09T09:00:00Z")).length, 1);
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2026-12-09T09:00:30Z")), []);
});

test("Anderer Wochentag zählt nicht", () => {
  assert.deepEqual(naechsteVorlesungen([{ ...mathe, tag: "DO" }], keine, um("2026-12-09T08:57:00Z")), []);
});

test("Ausfall: kein Treffer, als Einzeltag und als ganze Reihe", () => {
  const ausfall: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-09", ort: null, besonderheit: "AUSFALL" }];
  assert.deepEqual(naechsteVorlesungen([mathe], ausfall, um("2026-12-09T08:57:00Z")), []);
  assert.deepEqual(naechsteVorlesungen([{ ...mathe, besonderheit: "AUSFALL" }], keine, um("2026-12-09T08:57:00Z")), []);
  // Ausfall an einem anderen Tag stört nicht
  const andererTag: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-16", ort: null, besonderheit: "AUSFALL" }];
  assert.equal(naechsteVorlesungen([mathe], andererTag, um("2026-12-09T08:57:00Z")).length, 1);
});

test("Online-Termin: Ort aus der Reihe oder aus dem Einzeltag, Gastvortrag zählt", () => {
  assert.equal(naechsteVorlesungen([{ ...mathe, ort: "ONLINE" }], keine, um("2026-12-09T08:57:00Z"))[0].ort, "ONLINE");
  const online: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-09", ort: "ONLINE", besonderheit: "GASTVORTRAG" }];
  const [t] = naechsteVorlesungen([mathe], online, um("2026-12-09T08:57:00Z"));
  assert.equal(t.ort, "ONLINE");
});

test("Sommerzeit: Beginn nach Berliner Uhr", () => {
  // Mittwoch, 10.06.2026, 10:00 Uhr Berlin = 08:00 UTC
  const sommer = naechsteVorlesungen([mathe], keine, um("2026-06-10T07:56:00Z"));
  assert.equal(sommer.length, 1);
  assert.equal(sommer[0].beginn.toISOString(), "2026-06-10T08:00:00.000Z");
  // In Winterzeit-Rechnung wäre es 09:00 UTC: kein Treffer zu früh
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2026-06-10T08:56:00Z")), []);
});

test("Montag nach der Umstellung auf Sommerzeit", () => {
  const montag: BaldReihe = { ...mathe, tag: "MO" };
  // 30.03.2026, 10:00 Uhr Berlin = 08:00 UTC
  assert.equal(naechsteVorlesungen([montag], keine, um("2026-03-30T07:55:00Z")).length, 1);
  assert.deepEqual(naechsteVorlesungen([montag], keine, um("2026-03-30T08:55:00Z")), []);
});

test("Über Mitternacht: Termin um 00:02 am nächsten Tag", () => {
  const nacht: BaldReihe = { ...mathe, tag: "DO", start_zeit: "00:02:00" };
  // Mittwoch 23:58 Uhr Berlin = 22:58 UTC
  const [t] = naechsteVorlesungen([nacht], keine, um("2026-12-09T22:58:00Z"));
  assert.equal(t.datum, "2026-12-10");
  assert.equal(t.beginn.toISOString(), "2026-12-09T23:02:00.000Z");
});

test("Vorlesungsfreie Zeit und Prüfungszeit: kein Treffer", () => {
  assert.equal(naechsteVorlesungen([mathe], keine, um("2026-12-09T08:57:00Z"), 5, { semester: wise }).length, 1);
  // Mittwoch, 10.02.2027: Prüfungszeit
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2027-02-10T08:57:00Z"), 5, { semester: wise }), []);
  // Mittwoch, 07.10.2026: vor Vorlesungsbeginn
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2026-10-07T07:57:00Z"), 5, { semester: wise }), []);
});

test("Archiviertes Fach: kein Treffer", () => {
  assert.deepEqual(naechsteVorlesungen([mathe], keine, um("2026-12-09T08:57:00Z"), 5, { aktiveFaecher: ["f2"] }), []);
  assert.equal(naechsteVorlesungen([mathe], keine, um("2026-12-09T08:57:00Z"), 5, { aktiveFaecher: ["f1"] }).length, 1);
});

test("Mehrere Treffer nach Beginn sortiert, ohne Raum gibt null", () => {
  const frueh: BaldReihe = { id: "e2", fach_id: "f2", tag: "MI", start_zeit: "09:58:00" };
  const liste = naechsteVorlesungen([mathe, frueh], keine, um("2026-12-09T08:56:00Z"));
  assert.deepEqual(
    liste.map((t) => [t.eintragId, t.raum]),
    [
      ["e2", null],
      ["e1", "A 101"],
    ],
  );
});

test("Verschobener Termin: neue Uhrzeit zählt, die alte nicht", () => {
  const spaeter: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-09", ort: null, besonderheit: null, start_zeit: "12:00", end_zeit: "13:30" }];
  assert.deepEqual(naechsteVorlesungen([mathe], spaeter, um("2026-12-09T08:55:00Z")), [], "um 9:55 keine Erinnerung mehr");
  const treffer = naechsteVorlesungen([mathe], spaeter, um("2026-12-09T10:55:00Z"));
  assert.equal(treffer.length, 1);
  assert.equal(treffer[0].beginn.toISOString(), "2026-12-09T11:00:00.000Z");
  assert.equal(treffer[0].datum, "2026-12-09");
});

test("Auf einen anderen Tag verschoben: erinnert am neuen Tag, Datum bleibt der Tag in der Reihe", () => {
  const verlegt: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-09", ort: null, besonderheit: null, start_zeit: "14:00", end_zeit: "15:30", datum_neu: "2026-12-10" }];
  assert.deepEqual(naechsteVorlesungen([mathe], verlegt, um("2026-12-09T08:55:00Z")), [], "am Mittwoch nichts");
  const treffer = naechsteVorlesungen([mathe], verlegt, um("2026-12-10T12:57:00Z"));
  assert.equal(treffer.length, 1);
  assert.equal(treffer[0].datum, "2026-12-09");
  assert.equal(treffer[0].beginn.toISOString(), "2026-12-10T13:00:00.000Z");
});
