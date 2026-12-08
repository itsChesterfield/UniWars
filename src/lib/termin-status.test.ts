import { test } from "node:test";
import assert from "node:assert/strict";
import { kommendeDaten, passtZumWochentag, statusMarken, wirksamerStatus, type StatusAusnahme } from "./termin-status.ts";

const keine: StatusAusnahme[] = [];

test("Reihe Online ohne Einzeltag: Online, keine Besonderheit", () => {
  assert.deepEqual(wirksamerStatus({ id: "e1", ort: "ONLINE", besonderheit: "KEINE" }, keine, "2026-12-14"), {
    ort: "ONLINE",
    besonderheit: "KEINE",
    abweichend: false,
  });
});

test("Reihe Präsenz, Ausfall am 14.12.: nur dieser Tag fällt aus", () => {
  const reihe = { id: "e1", ort: "PRAESENZ", besonderheit: "KEINE" } as const;
  const ausnahmen: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-14", ort: null, besonderheit: "AUSFALL" }];
  assert.deepEqual(wirksamerStatus(reihe, ausnahmen, "2026-12-14"), { ort: "PRAESENZ", besonderheit: "AUSFALL", abweichend: true });
  assert.deepEqual(wirksamerStatus(reihe, ausnahmen, "2026-12-21"), { ort: "PRAESENZ", besonderheit: "KEINE", abweichend: false });
});

test("Einzeltag nur mit Ort: Besonderheit der Reihe bleibt", () => {
  const reihe = { id: "e1", ort: "ONLINE", besonderheit: "GASTVORTRAG" } as const;
  const ausnahmen: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2026-12-14", ort: "PRAESENZ", besonderheit: null }];
  assert.deepEqual(wirksamerStatus(reihe, ausnahmen, "2026-12-14"), { ort: "PRAESENZ", besonderheit: "GASTVORTRAG", abweichend: true });
});

test("Gastvortrag am Einzeltag mit Ort Online", () => {
  const ausnahmen: StatusAusnahme[] = [{ eintrag_id: "e1", datum: "2027-01-11", ort: "ONLINE", besonderheit: "GASTVORTRAG" }];
  const s = wirksamerStatus({ id: "e1", ort: "PRAESENZ", besonderheit: "KEINE" }, ausnahmen, "2027-01-11");
  assert.deepEqual(s, { ort: "ONLINE", besonderheit: "GASTVORTRAG", abweichend: true });
  assert.deepEqual(statusMarken(s), ["Online", "Gastvortrag"]);
});

test("Einzeltag eines anderen Eintrags zählt nicht, fehlende Spalten gelten als Präsenz", () => {
  const ausnahmen: StatusAusnahme[] = [{ eintrag_id: "e2", datum: "2026-12-14", ort: "ONLINE", besonderheit: null }];
  assert.deepEqual(wirksamerStatus({ id: "e1" }, ausnahmen, "2026-12-14"), { ort: "PRAESENZ", besonderheit: "KEINE", abweichend: false });
  assert.deepEqual(statusMarken(undefined), []);
});

test("passtZumWochentag: auch an Tagen mit Zeitumstellung, ungültige Daten nie", () => {
  assert.equal(passtZumWochentag("2026-12-14", "MO"), true);
  assert.equal(passtZumWochentag("2026-12-15", "MO"), false);
  assert.equal(passtZumWochentag("2026-03-29", "SO"), true);
  assert.equal(passtZumWochentag("2026-10-25", "SO"), true);
  assert.equal(passtZumWochentag("2026-02-31", "DI"), false);
  assert.equal(passtZumWochentag("14.12.2026", "MO"), false);
});

test("kommendeDaten: 16 Montage ab dem Montag dieser Woche", () => {
  const jetzt = new Date("2026-12-09T23:30:00Z"); // Do 00:30 in Berlin
  const montage = kommendeDaten("MO", jetzt, 16);
  assert.equal(montage.length, 16);
  assert.equal(montage[0], "2026-12-07");
  assert.equal(montage[15], "2027-03-22");
  assert.ok(montage.every((d) => passtZumWochentag(d, "MO")));
  assert.equal(kommendeDaten("SO", jetzt, 1)[0], "2026-12-13");
  assert.equal(kommendeDaten("FR", new Date("2026-03-29T10:00:00Z"), 2).join(), "2026-03-27,2026-04-03");
});
