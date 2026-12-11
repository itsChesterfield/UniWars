import { test } from "node:test";
import assert from "node:assert/strict";
import { aufgabeEingabePruefen, zeitraumPruefen, type AufgabeEingabe } from "./aufgabe-eingabe.ts";

const FACH = "11111111-1111-4111-8111-111111111111";
const gut: AufgabeEingabe = {
  titel: "  Hausarbeit  ", fachId: FACH, fertigBis: "2027-01-20T12:00", selbstBis: null,
  bearbeitungVon: "2027-01-05", bearbeitungBis: "2027-01-15", zeitschaetzungMin: 600, wichtigkeit: "HOCH",
};

test("gültige Eingabe wird bereinigt", () => {
  const r = aufgabeEingabePruefen("deadline", gut);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.wert.titel, "Hausarbeit");
    assert.equal(r.wert.fertigBis, new Date("2027-01-20T12:00").toISOString());
  }
});

test("Pflichtfelder je Art", () => {
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, titel: " " }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, fertigBis: null, fachId: null }).ok, true, "Aufgabe ohne Datum und Fach");
  assert.equal(aufgabeEingabePruefen("deadline", { ...gut, fertigBis: null }).ok, false);
  assert.equal(aufgabeEingabePruefen("pruefung", { ...gut, fachId: null }).ok, false);
});

test("Fehlerhafte Werte werden abgelehnt", () => {
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, titel: "x".repeat(201) }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, fachId: "kein-fach" }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, fertigBis: "morgen" }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, bearbeitungVon: "2027-02-30" }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, bearbeitungVon: "2027-01-16" }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, zeitschaetzungMin: 0 }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, zeitschaetzungMin: 1.5 }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, wichtigkeit: "DRINGEND" as AufgabeEingabe["wichtigkeit"] }).ok, false);
});

test("zeitraumPruefen", () => {
  assert.deepEqual(zeitraumPruefen("2027-01-05", "2027-01-05"), { ok: true });
  assert.equal(zeitraumPruefen("2027-01-06", "2027-01-05").ok, false);
  assert.equal(zeitraumPruefen("", "2027-01-05").ok, false);
});

test("Wiederholung: neue Regel, altes Format bleibt, Prüfung nie, ohne Datum nie", () => {
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, wiederholRegel: "jede:1:woche" }).ok, true);
  assert.equal(aufgabeEingabePruefen("deadline", { ...gut, wiederholRegel: "woechentlich_bis_2027-02-01" }).ok, true);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, wiederholRegel: "jeden Montag" }).ok, false);
  assert.equal(aufgabeEingabePruefen("pruefung", { ...gut, wiederholRegel: "jede:1:woche" }).ok, false);
  assert.equal(aufgabeEingabePruefen("todo", { ...gut, fertigBis: null, bearbeitungVon: null, bearbeitungBis: null, wiederholRegel: "jede:1:tag" }).ok, false);
});
