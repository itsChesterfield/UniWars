import { test } from "node:test";
import assert from "node:assert/strict";
import { vorlageAusAufgabe, vorlageAusZeile, vorlageKuerzel, vorlagenFinden, vorlagePruefen } from "./vorlage.ts";

test("vorlagePruefen: bereinigt und lehnt Unsinn ab", () => {
  const r = vorlagePruefen({ name: " Hausarbeit ", titel: "Hausarbeit", art: "ABGABE", zeitschaetzungMin: 1200, unteraufgaben: [" Thema finden ", "", "Gliederung"] });
  assert.deepEqual(r, { ok: true, wert: { name: "Hausarbeit", titel: "Hausarbeit", art: "ABGABE", zeitschaetzungMin: 1200, unteraufgaben: ["Thema finden", "Gliederung"] } });
  assert.equal(vorlagePruefen({ name: "", titel: "x", art: "AUFGABE", zeitschaetzungMin: null, unteraufgaben: [] }).ok, false);
  assert.equal(vorlagePruefen({ name: "x".repeat(61), titel: "x", art: "AUFGABE", zeitschaetzungMin: null, unteraufgaben: [] }).ok, false);
  assert.equal(vorlagePruefen({ name: "x", titel: "x", art: "FRIST" as never, zeitschaetzungMin: null, unteraufgaben: [] }).ok, false);
  assert.equal(vorlagePruefen({ name: "x", titel: "x", art: "AUFGABE", zeitschaetzungMin: 0, unteraufgaben: [] }).ok, false);
  assert.equal(vorlagePruefen({ name: "x", titel: "x", art: "AUFGABE", zeitschaetzungMin: null, unteraufgaben: Array(51).fill("a") }).ok, false);
});

test("vorlageAusZeile: unbekannte Werte werden übergangen", () => {
  const v = vorlageAusZeile({ id: "v", name: "n", titel: "t", art: "SONSTWAS", zeitschaetzung_min: null, unteraufgaben: ["a", 3, null, "b"] });
  assert.equal(v.art, "AUFGABE");
  assert.deepEqual(v.unteraufgaben, ["a", "b"]);
});

test("vorlageAusAufgabe: kein Datum, Unteraufgaben ohne doppelte", () => {
  const v = vorlageAusAufgabe({ titel: "Hausarbeit Quellenkritik", art: "ABGABE", zeitschaetzungMin: 900 }, ["Gliederung", "Gliederung", " Schreiben "]);
  assert.deepEqual(v, { name: "Hausarbeit Quellenkritik", titel: "Hausarbeit Quellenkritik", art: "ABGABE", zeitschaetzungMin: 900, unteraufgaben: ["Gliederung", "Schreiben"] });
  assert.equal(vorlageAusAufgabe({ titel: "x".repeat(80), art: "AUFGABE", zeitschaetzungMin: null }, []).name.length, 60);
});

test("Kürzel in der Schnellerfassung", () => {
  assert.deepEqual(vorlageKuerzel("/hausarbeit Freitag Mathe"), { kuerzel: "hausarbeit", rest: "Freitag Mathe" });
  assert.deepEqual(vorlageKuerzel("/"), { kuerzel: "", rest: "" });
  assert.equal(vorlageKuerzel("Hausarbeit"), null);
  const vorlagen = [{ name: "Übungsblatt" }, { name: "Hausarbeit" }, { name: "Mündliche Hausarbeit" }];
  assert.deepEqual(vorlagenFinden(vorlagen, "haus").map((v) => v.name), ["Hausarbeit", "Mündliche Hausarbeit"]);
  assert.deepEqual(vorlagenFinden(vorlagen, "").map((v) => v.name), ["Übungsblatt", "Hausarbeit", "Mündliche Hausarbeit"]);
});
