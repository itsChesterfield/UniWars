import { test } from "node:test";
import assert from "node:assert/strict";
import { datumAnzeigen, datumLesen, monatsRaster, tageVerschieben, zeitLesen } from "./datum-eingabe.ts";

const HEUTE = "2026-12-16";

test("datumLesen: deutsche Schreibweisen", () => {
  assert.equal(datumLesen("16.12.2026", HEUTE), "2026-12-16");
  assert.equal(datumLesen("3.1.27", HEUTE), "2027-01-03");
  assert.equal(datumLesen("03.01.", HEUTE), "2026-01-03");
  assert.equal(datumLesen("3.1", HEUTE), "2026-01-03");
  assert.equal(datumLesen("03012027", HEUTE), "2027-01-03");
  assert.equal(datumLesen(" 1-2-2027 ", HEUTE), "2027-02-01");
});

test("datumLesen: ohne Jahr in die Zukunft", () => {
  assert.equal(datumLesen("3.2.", HEUTE, true), "2027-02-03");
  assert.equal(datumLesen("20.12.", HEUTE, true), "2026-12-20");
  assert.equal(datumLesen("16.12.", HEUTE, true), "2026-12-16");
  assert.equal(datumLesen("3.2.2026", HEUTE, true), "2026-02-03");
});

test("datumLesen: Wörter", () => {
  assert.equal(datumLesen("heute", HEUTE), HEUTE);
  assert.equal(datumLesen("Morgen", HEUTE), "2026-12-17");
  assert.equal(datumLesen("übermorgen", "2026-12-31"), "2027-01-02");
});

test("datumLesen: Unsinn und unmögliche Tage", () => {
  for (const t of ["", "31.02.2027", "32.1.", "1.13.", "abc", "2026-12-16", "1.1.123"]) assert.equal(datumLesen(t, HEUTE), null, t);
  assert.equal(datumLesen("29.2.2028", HEUTE), "2028-02-29");
});

test("datumAnzeigen", () => {
  assert.equal(datumAnzeigen("2027-01-03"), "03.01.2027");
  assert.equal(datumAnzeigen("2027-01-03T09:15"), "03.01.2027");
  assert.equal(datumAnzeigen(""), "");
});

test("zeitLesen", () => {
  assert.equal(zeitLesen("9"), "09:00");
  assert.equal(zeitLesen("930"), "09:30");
  assert.equal(zeitLesen("09.30"), "09:30");
  assert.equal(zeitLesen("14:15 Uhr"), "14:15");
  assert.equal(zeitLesen("24:00"), null);
  assert.equal(zeitLesen("9:60"), null);
  assert.equal(zeitLesen(""), null);
});

test("tageVerschieben über Monats- und Sommerzeitgrenzen", () => {
  assert.equal(tageVerschieben("2027-03-27", 2), "2027-03-29");
  assert.equal(tageVerschieben("2027-01-01", -1), "2026-12-31");
});

test("monatsRaster: Dezember 2026 beginnt am Dienstag", () => {
  const w = monatsRaster(2026, 12);
  assert.deepEqual(w[0].slice(0, 3), [null, "2026-12-01", "2026-12-02"]);
  assert.equal(w.every((woche) => woche.length === 7), true);
  assert.equal(w.flat().filter(Boolean).length, 31);
});
