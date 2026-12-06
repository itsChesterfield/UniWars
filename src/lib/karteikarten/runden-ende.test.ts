import { test } from "node:test";
import assert from "node:assert/strict";
import { rundenEnde, sitztAnteil, wiederholText } from "./runden-ende.ts";

// Sonntag, 6. Dezember 2026, 18:00 in Berlin
const jetzt = new Date("2026-12-06T17:00:00Z");
const karte = (id: string, intervall: number, naechste: string) => ({ id, intervall_tage: intervall, zuletzt_gelernt: "2026-12-01T10:00:00Z", naechste_abfrage: naechste });

test("Anteil, der sitzt (ab 7 Tagen)", () => {
  assert.equal(sitztAnteil([]), 0);
  assert.equal(sitztAnteil([karte("a", 7, ""), karte("b", 3, ""), karte("c", 0, "")]), 33);
});

test("Wann die nächste Wiederholung ist", () => {
  assert.equal(wiederholText("2026-12-06T17:10:00Z", jetzt), "heute 18:10");
  assert.equal(wiederholText("2026-12-07T08:00:00Z", jetzt), "morgen");
  assert.equal(wiederholText("2026-12-09T08:00:00Z", jetzt), "Mi 9. Dez.");
});

test("Runde: Lernstand vorher und nachher, nächste Wiederholung, bis morgen fällig", () => {
  const vorher = [karte("a", 3, "2026-12-06T08:00:00Z"), karte("b", 5, "2026-12-06T08:00:00Z"), karte("c", 10, "2026-12-20T08:00:00Z")];
  const nachher = [karte("a", 8, "2026-12-14T17:00:00Z"), karte("b", 0, "2026-12-06T17:10:00Z"), karte("c", 10, "2026-12-20T08:00:00Z")];
  const e = rundenEnde(vorher, nachher, new Set(["a", "b"]), jetzt);
  assert.equal(e.vorher, 33);
  assert.equal(e.nachher, 67);
  assert.equal(e.naechste, "2026-12-06T17:10:00Z");
  assert.equal(e.morgen, 1);
});
