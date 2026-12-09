import { test } from "node:test";
import assert from "node:assert/strict";
import type { BaldVorlesung } from "./vorlesung-bald.ts";
import {
  erledigtAufraeumen,
  erledigtLesen,
  modusFrage,
  modusKandidat,
  modusSchluessel,
  vorlesungLage,
  vorlesungsmodusPfad,
} from "./vorlesungsmodus.ts";

const v = (eintragId: string, fachId: string, iso: string): BaldVorlesung => ({
  eintragId,
  fachId,
  datum: iso.slice(0, 10),
  beginn: new Date(iso),
  raum: null,
  ort: "PRAESENZ",
});

const mathe = v("e1", "f-mathe", "2026-12-09T09:00:00Z");
const bwl = v("e2", "f-bwl", "2026-12-09T09:02:00Z");

test("nimmt die erste Vorlesung, deren Fach gefragt werden will", () => {
  assert.equal(modusKandidat([mathe, bwl], new Set(["f-mathe", "f-bwl"]), []), mathe);
  assert.equal(modusKandidat([mathe, bwl], new Set(["f-bwl"]), []), bwl);
});

test("„Für dieses Fach nicht mehr fragen“: kein Banner", () => {
  assert.equal(modusKandidat([mathe], new Set(), []), null);
});

test("beantworteter Termin kommt nach dem Neuladen nicht wieder", () => {
  const erledigt = [modusSchluessel("e1", "2026-12-09")];
  assert.equal(modusKandidat([mathe, bwl], new Set(["f-mathe", "f-bwl"]), erledigt), bwl);
  assert.equal(modusKandidat([mathe], new Set(["f-mathe"]), erledigt), null);
});

test("dieselbe Vorlesung eine Woche später fragt wieder", () => {
  const naechsteWoche = v("e1", "f-mathe", "2026-12-16T09:00:00Z");
  assert.equal(modusKandidat([naechsteWoche], new Set(["f-mathe"]), [modusSchluessel("e1", "2026-12-09")]), naechsteWoche);
});

test("Aufräumen behält gestern und später, wirft Älteres und Kaputtes weg", () => {
  assert.deepEqual(
    erledigtAufraeumen(["a|2026-12-07", "b|2026-12-08", "c|2026-12-09", "c|2026-12-09", "kaputt"], "2026-12-08"),
    ["b|2026-12-08", "c|2026-12-09"],
  );
});

test("Speicher lesen übersteht leeren und kaputten Inhalt", () => {
  assert.deepEqual(erledigtLesen(null), []);
  assert.deepEqual(erledigtLesen("{kaputt"), []);
  assert.deepEqual(erledigtLesen('{"a":1}'), []);
  assert.deepEqual(erledigtLesen('["x|2026-12-09", 3]'), ["x|2026-12-09"]);
});

test("Fragetext mit Berliner Uhrzeit, auch im Sommer", () => {
  assert.equal(modusFrage("Mathe 1", new Date("2026-12-09T09:00:00Z")), "Mathe 1 beginnt um 10:00. Vorlesungsmodus starten?");
  assert.equal(modusFrage("Mathe 1", new Date("2026-06-10T08:15:00Z")), "Mathe 1 beginnt um 10:15. Vorlesungsmodus starten?");
});

test("Pfad zur Vorlesungsseite", () => {
  assert.equal(vorlesungsmodusPfad("e1", "2026-12-09"), "/vorlesung/e1?datum=2026-12-09");
});

test("Lage-Satz: Raum, Online, Gastvortrag, Ausfall, anderer Tag", () => {
  const zeit = { start: "10:00", ende: "11:30" };
  const p = { ort: "PRAESENZ" as const, besonderheit: "KEINE" as const };
  assert.equal(vorlesungLage("2026-12-09", "2026-12-09", zeit, " A 101 ", p), "Heute, 10:00 bis 11:30 · Raum A 101");
  assert.equal(vorlesungLage("2026-12-09", "2026-12-09", zeit, null, p), "Heute, 10:00 bis 11:30");
  assert.equal(vorlesungLage("2026-12-09", "2026-12-09", zeit, "A 101", { ort: "ONLINE", besonderheit: "GASTVORTRAG" }), "Heute, 10:00 bis 11:30 · Online · Gastvortrag");
  assert.equal(vorlesungLage("2026-12-09", "2026-12-09", zeit, "A 101", { ort: "PRAESENZ", besonderheit: "AUSFALL" }), "Heute, 10:00 bis 11:30 · Fällt aus");
  assert.equal(vorlesungLage("2026-12-16", "2026-12-09", zeit, "A 101", p), "Am 16.12.2026, 10:00 bis 11:30 · Raum A 101");
});
