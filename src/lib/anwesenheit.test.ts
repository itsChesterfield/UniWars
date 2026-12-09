import { test } from "node:test";
import assert from "node:assert/strict";
import {
  anwesenheitAb,
  anwesenheitStand,
  anwesenheitsQuote,
  erlaubteFehltermine,
  fachAnwesenheit,
  offeneFrage,
  fehltage,
  korrekturNachAenderung,
  terminVorbei,
  vergangeneTermine,
  type AnwesenheitReihe,
} from "./anwesenheit.ts";
import type { StatusAusnahme } from "./termin-status.ts";

const mathe: AnwesenheitReihe = { id: "e1", tag: "MO", end_zeit: "11:30:00" };
const keine: StatusAusnahme[] = [];
// Mittwoch, 09.12.2026, 12:00 Uhr in Berlin (Winterzeit, UTC+1)
const mittwoch = new Date("2026-12-09T11:00:00Z");

test("Quote: da, gesamt und offene Termine", () => {
  const termine = ["2026-11-23", "2026-11-30", "2026-12-07"];
  const erfasst = [
    { datum: "2026-11-23", da: true },
    { datum: "2026-11-30", da: false },
  ];
  assert.deepEqual(anwesenheitsQuote(termine, erfasst), { da: 1, gesamt: 3, offen: ["2026-12-07"] });
});

test("Quote: Erfassungen außerhalb der Termine zählen nicht, doppelte Termine nur einmal", () => {
  const erfasst = [
    { datum: "2026-11-23", da: true },
    { datum: "2026-11-16", da: true },
  ];
  assert.deepEqual(anwesenheitsQuote(["2026-11-23", "2026-11-23"], erfasst), { da: 1, gesamt: 1, offen: [] });
  assert.deepEqual(anwesenheitsQuote([], erfasst), { da: 0, gesamt: 0, offen: [] });
});

test("Fehltage: nur „nicht da“ zählt, Korrektur wird addiert", () => {
  const erfasst = [{ da: false }, { da: true }, { da: false }];
  assert.equal(fehltage(erfasst, 0), 2);
  assert.equal(fehltage(erfasst, 3), 5);
  assert.equal(fehltage([], 1), 1);
});

test("Fehltage: nie unter 0", () => {
  assert.equal(fehltage([{ da: false }], -4), 0);
  assert.equal(fehltage([], -1), 0);
});

test("Korrektur nach +/−: Zähler ändert sich um delta, Erfassung bleibt", () => {
  // 2 erfasste Fehltermine, Zähler 2 → Plus: 3, Korrektur 1
  assert.equal(korrekturNachAenderung(2, 1, 2), 1);
  // Minus von 2 auf 1, beide Fehltermine erfasst → Korrektur −1
  assert.equal(korrekturNachAenderung(2, -1, 2), -1);
  // Bei 0 bleibt es bei 0
  assert.equal(korrekturNachAenderung(0, -1, 0), 0);
  // Der neue Zähler stimmt immer mit fehltage() überein
  const erfasst = [{ da: false }, { da: false }];
  assert.equal(fehltage(erfasst, korrekturNachAenderung(2, -1, 2)), 1);
});

test("Termin vorbei: erst ab dem Ende, Berliner Zeit", () => {
  assert.equal(terminVorbei("2026-12-07", "11:30:00", mittwoch), true);
  assert.equal(terminVorbei("2026-12-14", "11:30:00", mittwoch), false);
  assert.equal(terminVorbei("2026-12-09", "11:59", mittwoch), true);
  assert.equal(terminVorbei("2026-12-09", "12:00", mittwoch), true);
  assert.equal(terminVorbei("2026-12-09", "12:01", mittwoch), false);
});

test("Termin vorbei: Sommerzeit nach der Umstellung", () => {
  // Montag, 30.03.2026: Berlin ist UTC+2. 09:30 UTC = 11:30 Uhr in Berlin.
  assert.equal(terminVorbei("2026-03-30", "11:30:00", new Date("2026-03-30T09:30:00Z")), true);
  assert.equal(terminVorbei("2026-03-30", "11:30:00", new Date("2026-03-30T09:29:00Z")), false);
});

test("Vergangene Termine: nur der Wochentag, ab dem Startdatum, bis heute", () => {
  assert.deepEqual(vergangeneTermine(mathe, keine, "2026-11-18", mittwoch), ["2026-11-23", "2026-11-30", "2026-12-07"]);
  assert.deepEqual(vergangeneTermine(mathe, keine, "2026-11-23", mittwoch), ["2026-11-23", "2026-11-30", "2026-12-07"]);
  assert.deepEqual(vergangeneTermine(mathe, keine, "2026-12-10", mittwoch), []);
});

test("Vergangene Termine: Ausfall zählt nicht", () => {
  const ausfall: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-11-30", ort: null, besonderheit: "AUSFALL" }];
  assert.deepEqual(vergangeneTermine(mathe, ausfall, "2026-11-18", mittwoch), ["2026-11-23", "2026-12-07"]);
  // Ganze Reihe fällt aus
  assert.deepEqual(vergangeneTermine({ ...mathe, besonderheit: "AUSFALL" }, keine, "2026-11-18", mittwoch), []);
  // Gastvortrag zählt
  const gast: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-11-30", ort: null, besonderheit: "GASTVORTRAG" }];
  assert.deepEqual(vergangeneTermine(mathe, gast, "2026-11-23", mittwoch).length, 3);
});

test("Vergangene Termine: heutiger Termin erst nach seinem Ende", () => {
  const heute = { ...mathe, tag: "MI" as const, end_zeit: "12:00:00" };
  assert.deepEqual(vergangeneTermine(heute, keine, "2026-12-09", mittwoch), ["2026-12-09"]);
  assert.deepEqual(vergangeneTermine({ ...heute, end_zeit: "13:30:00" }, keine, "2026-12-09", mittwoch), []);
});

test("Vergangene Termine: ungültiges Startdatum, Obergrenze 60 Wochen", () => {
  assert.deepEqual(vergangeneTermine(mathe, keine, "gestern", mittwoch), []);
  assert.equal(vergangeneTermine(mathe, keine, "2020-01-01", mittwoch).length, 60);
});

// ---------------------------------------------------------------------------
// Paket 3
// ---------------------------------------------------------------------------

test("Zählbeginn: erste Erfassung, sonst heute, nie vor Semesterbeginn", () => {
  assert.equal(anwesenheitAb("2026-10-12", [], "2026-12-09"), "2026-12-09");
  assert.equal(anwesenheitAb("2026-10-12", ["2026-11-30", "2026-11-16"], "2026-12-09"), "2026-11-16");
  assert.equal(anwesenheitAb("2026-10-12", ["2026-09-28"], "2026-12-09"), "2026-10-12");
  assert.equal(anwesenheitAb(null, ["2026-09-28"], "2026-12-09"), "2026-09-28");
});

test("Stand eines Termins", () => {
  const erfasst = [
    { eintrag_id: "e1", datum: "2026-11-30", da: true },
    { eintrag_id: "e1", datum: "2026-12-07", da: false },
  ];
  assert.equal(anwesenheitStand("e1", "2026-11-30", erfasst), "da");
  assert.equal(anwesenheitStand("e1", "2026-12-07", erfasst), "gefehlt");
  assert.equal(anwesenheitStand("e1", "2026-11-23", erfasst), "offen");
  assert.equal(anwesenheitStand("e2", "2026-11-30", erfasst), "offen");
});

test("Fach-Anwesenheit über mehrere Einträge, neueste zuerst, Ausfall zählt nicht", () => {
  const uebung: AnwesenheitReihe = { id: "e2", tag: "DI", end_zeit: "16:00:00" };
  const ausfall: StatusAusnahme[] = [{ eintrag_id: "e2", datum: "2026-12-01", ort: null, besonderheit: "AUSFALL" }];
  const erfasst = [
    { eintrag_id: "e1", datum: "2026-11-23", da: true },
    { eintrag_id: "e1", datum: "2026-11-30", da: false },
    { eintrag_id: "e2", datum: "2026-11-24", da: true },
    // Fremder Eintrag zählt nicht mit
    { eintrag_id: "e9", datum: "2026-11-24", da: false },
  ];
  const stand = fachAnwesenheit([mathe, uebung], ausfall, erfasst, "2026-11-23", mittwoch);
  // Termine: e1 23.11., 30.11., 07.12.; e2 24.11., (01.12. Ausfall), 08.12.
  assert.equal(stand.gesamt, 5);
  assert.equal(stand.da, 2);
  assert.deepEqual(stand.verpasst, [{ eintragId: "e1", datum: "2026-11-30" }]);
  assert.deepEqual(stand.offen, [
    { eintragId: "e2", datum: "2026-12-08" },
    { eintragId: "e1", datum: "2026-12-07" },
  ]);
});

test("Erlaubte Fehltermine nur mit Pflicht, nie unter 0", () => {
  assert.equal(erlaubteFehltermine(null, 2), null);
  assert.equal(erlaubteFehltermine(3, 1), 2);
  assert.equal(erlaubteFehltermine(3, 5), 0);
});

test("Frage nach der Vorlesung: zuletzt beendeter offener Termin von heute", () => {
  const frueh: AnwesenheitReihe = { id: "a", tag: "MI", end_zeit: "09:30:00" };
  const mittag: AnwesenheitReihe = { id: "b", tag: "MI", end_zeit: "11:45:00" };
  const spaeter: AnwesenheitReihe = { id: "c", tag: "MI", end_zeit: "14:00:00" };
  const gestern: AnwesenheitReihe = { id: "d", tag: "DI", end_zeit: "11:00:00" };
  const alle = [frueh, mittag, spaeter, gestern];
  assert.deepEqual(offeneFrage(alle, keine, [], mittwoch), { eintragId: "b", datum: "2026-12-09" });
  // Beantwortet: der nächste ältere
  assert.deepEqual(offeneFrage(alle, keine, [{ eintrag_id: "b", datum: "2026-12-09", da: true }], mittwoch), { eintragId: "a", datum: "2026-12-09" });
  // Übersprungen zählt wie beantwortet
  assert.deepEqual(offeneFrage(alle, keine, [], mittwoch, ["b:2026-12-09"]), { eintragId: "a", datum: "2026-12-09" });
  // Ausfall: keine Frage
  const ausfall: StatusAusnahme[] = [
    { eintrag_id: "a", datum: "2026-12-09", ort: null, besonderheit: "AUSFALL" },
    { eintrag_id: "b", datum: "2026-12-09", ort: null, besonderheit: "AUSFALL" },
  ];
  assert.equal(offeneFrage(alle, ausfall, [], mittwoch), null);
});
