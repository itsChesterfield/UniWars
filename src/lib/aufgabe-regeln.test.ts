import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufgabe } from "./aufgabe.ts";
import { erledigtDieseWoche, istAbgabeOderPruefungBald, istInInbox, istUeberfaellig, wochenMontag, zeitraumAbgelaufen } from "./aufgabe-regeln.ts";

const mittwoch = new Date("2026-12-16T11:00:00Z"); // Mi 12:00 Berlin

function aufgabe(teil: Partial<Aufgabe>): Aufgabe {
  return {
    quelle: "todo", id: "x", art: "AUFGABE", titel: "Aufgabe", fachId: "f", fertigBis: null, selbstBis: null,
    bearbeitungVon: "2026-12-14", bearbeitungBis: "2026-12-18", zeitschaetzungMin: null, wichtigkeit: "MITTEL",
    unteraufgaben: { gesamt: 0, erledigt: 0 }, gewichtung: null, note: null, noteId: null,
    erstelltAm: "2026-12-01T08:00:00Z", erledigt: false, erledigtAm: null, istUnteraufgabe: false,
    raum: null, dauerMinuten: null, wiederholRegel: null, deadlineTyp: null, ...teil,
  };
}

test("Inbox: Fach oder Endpunkt fehlt, Bearbeitungszeitraum ist egal", () => {
  const ende = "2026-12-20T12:00:00Z";
  assert.equal(istInInbox(aufgabe({ fertigBis: ende }), mittwoch), false);
  assert.equal(istInInbox(aufgabe({ fertigBis: ende, fachId: null }), mittwoch), true, "ohne Fach");
  assert.equal(istInInbox(aufgabe({ fertigBis: null }), mittwoch), true, "ohne Endpunkt");
  assert.equal(istInInbox(aufgabe({ fertigBis: ende, bearbeitungVon: null, bearbeitungBis: null }), mittwoch), false, "ohne Zeitraum");
  assert.equal(istInInbox(aufgabe({ fachId: null, erledigt: true }), mittwoch), false, "erledigte nie");
  assert.equal(istInInbox(aufgabe({ fachId: null, istUnteraufgabe: true }), mittwoch), false, "Unteraufgaben nie");
  assert.equal(istInInbox(aufgabe({ art: "ABGABE", quelle: "deadline", fertigBis: null }), mittwoch), false, "Abgaben nie");
  assert.equal(istInInbox(aufgabe({ art: "PRUEFUNG", quelle: "pruefung", fachId: null }), mittwoch), false, "Prüfungen nie");
});

test("Überfällig: mehr als 2 Tage nach der Deadline", () => {
  assert.equal(istUeberfaellig(aufgabe({ fertigBis: "2026-12-14T23:00:00+01:00" }), mittwoch), false, "2 Tage: noch normal");
  assert.equal(istUeberfaellig(aufgabe({ fertigBis: "2026-12-13T23:00:00+01:00" }), mittwoch), true, "3 Tage: überfällig");
  assert.equal(istUeberfaellig(aufgabe({ fertigBis: "2026-12-13T23:00:00+01:00", erledigt: true }), mittwoch), false);
});

test("Überfällig ohne Deadline: mehr als 2 Tage nach dem Zeitraumende", () => {
  assert.equal(istUeberfaellig(aufgabe({ bearbeitungVon: "2026-12-01", bearbeitungBis: "2026-12-14" }), mittwoch), false);
  assert.equal(istUeberfaellig(aufgabe({ bearbeitungVon: "2026-12-01", bearbeitungBis: "2026-12-13" }), mittwoch), true);
  assert.equal(istUeberfaellig(aufgabe({ bearbeitungVon: null, bearbeitungBis: null }), mittwoch), false);
});

test("Zeitraum abgelaufen: Ende liegt vor heute", () => {
  assert.equal(zeitraumAbgelaufen(aufgabe({ bearbeitungBis: "2026-12-15" }), mittwoch), true);
  assert.equal(zeitraumAbgelaufen(aufgabe({ bearbeitungBis: "2026-12-16" }), mittwoch), false);
});

test("Wochenmontag in Berlin, auch sonntags spät und montags früh", () => {
  assert.equal(wochenMontag(mittwoch).toISOString(), "2026-12-13T23:00:00.000Z");
  assert.equal(wochenMontag(new Date("2026-12-20T22:30:00Z")).toISOString(), "2026-12-13T23:00:00.000Z", "So 23:30");
  assert.equal(wochenMontag(new Date("2026-12-20T23:30:00Z")).toISOString(), "2026-12-20T23:00:00.000Z", "Mo 00:30");
  assert.equal(wochenMontag(new Date("2027-03-31T10:00:00Z")).toISOString(), "2027-03-28T22:00:00.000Z", "Woche mit Zeitumstellung");
});

test("Erledigt diese Woche: Montag bis Sonntag, ab Montag leer", () => {
  const a = aufgabe({ erledigt: true, erledigtAm: "2026-12-14T07:00:00Z" });
  assert.equal(erledigtDieseWoche(a, mittwoch), true);
  assert.equal(erledigtDieseWoche(a, new Date("2026-12-20T22:30:00Z")), true, "Sonntagabend noch drin");
  assert.equal(erledigtDieseWoche(a, new Date("2026-12-21T08:00:00Z")), false, "Montag leer");
  assert.equal(erledigtDieseWoche(aufgabe({ erledigt: true, erledigtAm: "2026-12-13T22:00:00Z" }), mittwoch), false, "letzte Woche");
  assert.equal(erledigtDieseWoche(aufgabe({ erledigt: true, erledigtAm: null }), mittwoch), false, "ohne Zeitpunkt");
});

test("Abgaben und Prüfungen der nächsten 14 Tage", () => {
  assert.equal(istAbgabeOderPruefungBald(aufgabe({ art: "ABGABE", fertigBis: "2026-12-30T12:00:00+01:00" }), mittwoch), true);
  assert.equal(istAbgabeOderPruefungBald(aufgabe({ art: "ABGABE", fertigBis: "2026-12-31T12:00:00+01:00" }), mittwoch), false);
  assert.equal(istAbgabeOderPruefungBald(aufgabe({ art: "AUFGABE", fertigBis: "2026-12-20T12:00:00+01:00" }), mittwoch), false);
  assert.equal(istAbgabeOderPruefungBald(aufgabe({ art: "PRUEFUNG", fertigBis: "2026-12-15T12:00:00+01:00" }), mittwoch), true, "gestern, noch nicht überfällig");
});
