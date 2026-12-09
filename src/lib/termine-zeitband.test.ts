import { test } from "node:test";
import assert from "node:assert/strict";
import { bandOben, fehltageWarnung, fuenfWerktage, gezogenerStart, jetztImBand, kartenLink, ohneVorlesungenNach, pruefungsHinweis, zeitSpanne } from "./termine-zeitband.ts";

const leer = { stundenplan: [], deadlines: [], pruefungen: [], fachName: () => null };

test("fuenfWerktage: immer Montag bis Freitag der laufenden Woche", () => {
  // Donnerstag, 3.12.2026
  const tage = fuenfWerktage(leer, new Date("2026-12-03T10:00:00Z"));
  assert.deepEqual(tage.map((t) => t.kurz), ["Mo", "Di", "Mi", "Do", "Fr"]);
  assert.equal(tage[0].datum, "2026-11-30");
  assert.equal(tage[3].heute, true);
});

test("fuenfWerktage: am Wochenende die nächste Woche", () => {
  for (const tag of ["2026-12-05T10:00:00Z", "2026-12-06T10:00:00Z"]) {
    const tage = fuenfWerktage(leer, new Date(tag));
    assert.deepEqual(tage.map((t) => t.datum), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    assert.ok(tage.every((t) => !t.heute));
  }
});

test("bandOben, jetztImBand, zeitSpanne", () => {
  assert.deepEqual(bandOben(10, 11.5), { oben: 16.67, hoehe: 12.5 });
  assert.deepEqual(bandOben(23, 23.5), { oben: 94, hoehe: 6 });
  assert.equal(jetztImBand(14), 0.5);
  assert.equal(jetztImBand(21), null);
  assert.equal(zeitSpanne(8.25, 9.75), "08:15 bis 09:45");
});

test("ohneVorlesungenNach: ab dem Tag nach Vorlesungsende nur noch Prüfungen und Fristen", () => {
  const stunde = { id: "s", von: 10, bis: 11.5, titel: "Mathe", ort: "", fachId: null, art: "stunde" as const };
  const pruefung = { id: "p", von: 9, bis: 10.5, titel: "Klausur", ort: "", fachId: null, art: "pruefung" as const };
  const tag = (datum: string) => ({ datum, kurz: "Mo", zahl: 1, heute: false, ereignisse: [stunde, pruefung] });
  const tage = [tag("2027-02-05"), tag("2027-02-08")];
  const ergebnis = ohneVorlesungenNach(tage, "2027-02-05");
  assert.equal(ergebnis[0].ereignisse.length, 2);
  assert.deepEqual(ergebnis[1].ereignisse.map((e) => e.art), ["pruefung"]);
  assert.equal(ohneVorlesungenNach(tage, null), tage);
});

test("pruefungsHinweis: nur, wenn Tage nach dem Vorlesungsende gezeigt werden", () => {
  const woche = ["2027-02-08", "2027-02-09", "2027-02-10", "2027-02-11", "2027-02-12"];
  assert.equal(pruefungsHinweis(woche, null, null), null);
  assert.equal(pruefungsHinweis(woche, "2027-02-12", "2027-03-05"), null);
  assert.match(pruefungsHinweis(woche, "2027-02-10", "2027-03-05") ?? "", /^Die Vorlesungen enden am 10. Februar/);
  assert.equal(pruefungsHinweis(woche, "2027-02-05", "2027-03-05"), "Prüfungsphase bis 5. März. Vorlesungen sind ausgeblendet.");
  assert.equal(pruefungsHinweis(woche, "2027-01-29", "2027-02-05"), "Vorlesungsfreie Zeit. Vorlesungen sind ausgeblendet.");
});

test("fehltageWarnung: ab höchstens einem übrigen Fehltermin, nur mit Pflicht", () => {
  const f = { anwesenheitspflicht: true, max_fehltage: 3, fehltage_genutzt: 1 };
  assert.equal(fehltageWarnung(f), null);
  assert.equal(fehltageWarnung({ ...f, fehltage_genutzt: 2 }), "Nur noch ein Fehltermin übrig.");
  assert.match(fehltageWarnung({ ...f, fehltage_genutzt: 4 }) ?? "", /^Keine Fehltermine mehr übrig/);
  assert.equal(fehltageWarnung({ ...f, anwesenheitspflicht: false, fehltage_genutzt: 3 }), null);
  assert.equal(fehltageWarnung({ ...f, max_fehltage: null }), null);
});

test("kartenLink und gezogenerStart", () => {
  assert.equal(kartenLink(" H 2.03 ", "TH Köln, Köln"), "https://www.google.com/maps/search/?api=1&query=H%202.03%2C%20TH%20K%C3%B6ln%2C%20K%C3%B6ln");
  assert.equal(kartenLink("A1", null), "https://www.google.com/maps/search/?api=1&query=A1");
  assert.equal(gezogenerStart(10, 0.6), "10:30");
  assert.equal(gezogenerStart(10, -0.1), "10:00");
  assert.equal(gezogenerStart(8, -20), "00:00");
  assert.equal(gezogenerStart(20, 10), "23:45");
});
