import { test } from "node:test";
import assert from "node:assert/strict";
import { eingabeLesen } from "./eingabe.ts";
import { datumAufloesen } from "./ki/assistent.ts";
import { woche } from "./hub-buehne.ts";
import { tagesplan } from "./hub-tisch.ts";

test("Schnelleingabe und Studio speichern dieselbe Berliner Uhrzeit", () => {
  for (const [datum, utc] of [["2026-03-29", "12"], ["2026-10-25", "13"], ["2026-10-26", "13"]]) {
    const jetzt = new Date(datum + "T09:00:00Z");
    const soll = datum + "T" + utc + ":00:00.000Z";
    assert.equal(eingabeLesen("Abgabe heute 14 Uhr", { jetzt, faecher: [] }).start, soll);
    assert.equal(datumAufloesen(datum + " 14:00", jetzt)?.iso, soll);
  }
});

test("Verschobener Unterricht belegt ausschließlich die neue Zeit und entfällt bei Ausfall", () => {
  const reihe = { id: "vl", tag: "MI" as const, start_zeit: "09:00", end_zeit: "10:00", fach_id: "st", raum: null };
  function lernzeit(ausfall: boolean) {
    const tage = woche({
      stundenplan: [reihe], deadlines: [], pruefungen: [], fachName: () => "Statistik",
      ausnahmen: [{
        eintrag_id: reihe.id, datum: "2026-11-18", datum_neu: "2026-11-19",
        start_zeit: "10:00", end_zeit: "12:00", ort: "ONLINE", besonderheit: ausfall ? "AUSFALL" : "KEINE",
      }],
    }, new Date("2026-11-18T07:00:00Z"));
    return tage.slice(2, 4).map((tag) => {
      const plan = tagesplan(tag.ereignisse, null, null, false, { von: 9, bis: 13 });
      const frei = plan.find((b) => b.art === "luecke");
      return [frei?.von, frei?.bis];
    });
  }
  assert.deepEqual(lernzeit(false), [[9, 13], [9, 10]]);
  assert.deepEqual(lernzeit(true), [[9, 13], [9, 13]]);
});
