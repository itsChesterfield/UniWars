import { test } from "node:test";
import assert from "node:assert/strict";
import { MINDESTABSTAND, abstandText, semesterLinie, type LinienEintrag } from "./semester-linie.ts";
import type { SemesterTermine } from "./semester.ts";

const WINTER: SemesterTermine = {
  semester: "2026W",
  vorlesung_beginn: "2026-10-12",
  vorlesung_ende: "2027-02-05",
  pruefung_beginn: "2027-02-08",
  pruefung_ende: "2027-02-26",
  rueckmeldung_bis: null,
};
const JETZT = new Date("2026-12-11T09:00:00Z"); // Freitag, 10 Uhr in Berlin

const e = (id: string, termin: string, art: LinienEintrag["art"] = "ABGABE"): LinienEintrag => ({
  quelle: art === "PRUEFUNG" ? "pruefung" : "deadline",
  id,
  art,
  titel: id,
  fachId: null,
  termin,
  raum: null,
});

test("ohne Semester oder nach dem Ende bleibt die Linie leer", () => {
  assert.deepEqual(semesterLinie([e("a", "2026-12-20T10:00:00Z")], JETZT, null), { leer: true });
  assert.deepEqual(semesterLinie([e("a", "2027-03-02T10:00:00Z")], new Date("2027-02-27T12:00:00Z"), WINTER), { leer: true });
  // Am letzten Prüfungstag gibt es die Linie noch
  assert.equal(semesterLinie([], new Date("2027-02-26T12:00:00Z"), WINTER).leer, false);
});

test("ohne Einträge: Linie mit Marken, aber ohne Punkte und ohne nächste Prüfung", () => {
  const l = semesterLinie([], JETZT, WINTER);
  assert.equal(l.leer, false);
  if (l.leer) return;
  assert.equal(l.punkte.length, 0);
  assert.equal(l.naechstePruefung, null);
  assert.equal(l.endeDatum, "2027-02-26");
});

test("Lage: heute links, Ende des Prüfungszeitraums rechts, Vergangenes und Späteres fällt weg", () => {
  const l = semesterLinie(
    [e("gestern", "2026-12-10T10:00:00Z"), e("heute", "2026-12-11T00:30:00Z"), e("ende", "2027-02-26T21:00:00Z"), e("danach", "2027-02-27T10:00:00Z")],
    JETZT,
    WINTER,
  );
  assert.equal(l.leer, false);
  if (l.leer) return;
  assert.deepEqual(l.punkte.map((p) => p.eintraege[0].id), ["heute", "ende"]);
  assert.ok(l.punkte[0].lage < 0.01);
  assert.ok(l.punkte[1].lage > 0.99 && l.punkte[1].lage <= 1);
});

test("dichte Einträge werden zusammengefasst, Arten gemischt gekennzeichnet", () => {
  const l = semesterLinie(
    [e("a", "2027-01-15T10:00:00Z"), e("b", "2027-01-16T10:00:00Z", "PRUEFUNG"), e("c", "2027-02-10T08:00:00Z", "PRUEFUNG"), e("d", "2026-12-18T13:00:00Z")],
    JETZT,
    WINTER,
  );
  assert.equal(l.leer, false);
  if (l.leer) return;
  assert.equal(l.punkte.length, 3);
  const zusammen = l.punkte.find((p) => p.eintraege.length === 2);
  assert.ok(zusammen);
  assert.equal(zusammen.art, "GEMISCHT");
  assert.deepEqual(zusammen.eintraege.map((x) => x.id), ["a", "b"]);
  // Getrennte Punkte halten den Mindestabstand
  for (let i = 1; i < l.punkte.length; i++) assert.ok(l.punkte[i].lage - l.punkte[i - 1].lage >= MINDESTABSTAND * 0.5);
  assert.equal(l.punkte.find((p) => p.eintraege[0].id === "c")?.art, "PRUEFUNG");
});

test("nächste Prüfung mit Tagen nach Berliner Kalender", () => {
  const l = semesterLinie([e("abgabe", "2026-12-12T10:00:00Z"), e("klausur", "2027-01-03T08:00:00Z", "PRUEFUNG")], JETZT, WINTER);
  assert.equal(l.leer, false);
  if (l.leer) return;
  assert.equal(l.naechstePruefung?.eintrag.id, "klausur");
  assert.equal(l.naechstePruefung?.tage, 23);
});

test("Marken: Monatsanfänge und Montage, Prüfungszeitraum hinterlegt", () => {
  const l = semesterLinie([], JETZT, WINTER);
  assert.equal(l.leer, false);
  if (l.leer) return;
  assert.deepEqual(l.marken.filter((m) => m.art === "monat").map((m) => m.text), ["Jan", "Feb"]);
  assert.ok(l.marken.some((m) => m.text === "21.12.") && !l.marken.some((m) => m.text === "14.12."));
  // Montag 14.12. liegt zu dicht am linken Rand; Montag 1.2. ist zugleich Monatsanfang: nur einmal als Monat
  assert.ok(!l.marken.some((m) => m.text === "1.2."));
  for (let i = 1; i < l.marken.length; i++) assert.ok(l.marken[i].lage > l.marken[i - 1].lage);
  assert.ok(l.pruefungszeit);
  assert.ok(l.pruefungszeit.von > 0.7 && l.pruefungszeit.bis === 1);
  // Mitten im Prüfungszeitraum beginnt die Hinterlegung links
  const mitten = semesterLinie([], new Date("2027-02-15T10:00:00Z"), WINTER);
  assert.equal(mitten.leer, false);
  if (!mitten.leer) assert.equal(mitten.pruefungszeit?.von, 0);
});

test("ohne Prüfungszeitraum endet die Linie mit der Vorlesungszeit", () => {
  const l = semesterLinie([], JETZT, { ...WINTER, pruefung_beginn: null, pruefung_ende: null });
  assert.equal(l.leer, false);
  if (!l.leer) {
    assert.equal(l.endeDatum, "2027-02-05");
    assert.equal(l.pruefungszeit, null);
  }
});

test("Abstandstext", () => {
  assert.equal(abstandText(0), "heute");
  assert.equal(abstandText(1), "morgen");
  assert.equal(abstandText(23), "in 23 Tagen");
});
