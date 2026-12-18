import { test } from "node:test";
import assert from "node:assert/strict";
import { aboAbgelaufen, faelligePushes, type PushFach } from "./vorlesung-push.ts";
import type { BaldReihe } from "./vorlesung-bald.ts";
import type { SemesterTermine } from "./semester.ts";

// Mittwoch, 09.12.2026, Mathe um 10:00 Berliner Zeit (09:00 UTC)
const mathe: BaldReihe = { id: "e1", fach_id: "f1", tag: "MI", start_zeit: "10:00:00", raum: "A 101" };
const fach: PushFach = { id: "f1", name: "Mathe 1", aktiv: true, vorlesungsmodus_fragen: true };
const basis = { eintraege: [mathe], ausnahmen: [], faecher: [fach], semester: null };
const wise: SemesterTermine = {
  semester: "2026W",
  vorlesung_beginn: "2026-10-12",
  vorlesung_ende: "2027-02-05",
  pruefung_beginn: "2027-02-08",
  pruefung_ende: "2027-02-26",
  rueckmeldung_bis: null,
};

test("Vorlesung in 5 Minuten: eine Erinnerung mit Raum und Link", () => {
  assert.deepEqual(faelligePushes(basis, new Date("2026-12-09T08:55:00Z")), [
    {
      eintragId: "e1",
      datum: "2026-12-09",
      nachricht: { titel: "Mathe 1 in 5 Min · A 101", text: "Tippen öffnet den Vorlesungsmodus.", url: "/vorlesung/e1?datum=2026-12-09", tag: "vorlesung-e1-2026-12-09" },
    },
  ]);
});

test("in 6 Minuten noch nicht, nach Beginn nicht mehr", () => {
  assert.deepEqual(faelligePushes(basis, new Date("2026-12-09T08:54:00Z")), []);
  assert.deepEqual(faelligePushes(basis, new Date("2026-12-09T09:00:30Z")), []);
});

test("Lauf verspätet: Erinnerung kommt mit der echten Restzeit", () => {
  assert.equal(faelligePushes(basis, new Date("2026-12-09T08:57:00Z"))[0].nachricht.titel, "Mathe 1 in 3 Min · A 101");
});

test("Ausfall, Online-Einzeltag", () => {
  const ausfall = [{ eintrag_id: "e1", datum: "2026-12-09", ort: null, besonderheit: "AUSFALL" as const }];
  assert.deepEqual(faelligePushes({ ...basis, ausnahmen: ausfall }, new Date("2026-12-09T08:55:00Z")), []);
  const online = [{ eintrag_id: "e1", datum: "2026-12-09", ort: "ONLINE" as const, besonderheit: null }];
  assert.equal(faelligePushes({ ...basis, ausnahmen: online }, new Date("2026-12-09T08:55:00Z"))[0].nachricht.titel, "Mathe 1 in 5 Min · Online");
});

test("archiviertes Fach und „nicht mehr fragen“: kein Push", () => {
  const jetzt = new Date("2026-12-09T08:55:00Z");
  assert.deepEqual(faelligePushes({ ...basis, faecher: [{ ...fach, aktiv: false }] }, jetzt), []);
  assert.deepEqual(faelligePushes({ ...basis, faecher: [{ ...fach, vorlesungsmodus_fragen: false }] }, jetzt), []);
  assert.deepEqual(faelligePushes({ ...basis, faecher: [] }, jetzt), [], "Fach fehlt");
});

test("vorlesungsfreie Zeit: kein Push, Vorlesungszeit: Push", () => {
  assert.equal(faelligePushes({ ...basis, semester: wise }, new Date("2026-12-09T08:55:00Z")).length, 1);
  // Mittwoch, 10.02.2027: Prüfungszeit
  assert.deepEqual(faelligePushes({ ...basis, semester: wise }, new Date("2027-02-10T08:55:00Z")), []);
});

test("abgelaufene Abos erkennen", () => {
  assert.equal(aboAbgelaufen(404), true);
  assert.equal(aboAbgelaufen(410), true);
  assert.equal(aboAbgelaufen(201), false);
  assert.equal(aboAbgelaufen(429), false);
});
