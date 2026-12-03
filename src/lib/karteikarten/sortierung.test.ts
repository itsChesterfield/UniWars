import { test } from "node:test";
import assert from "node:assert/strict";
import { klick, sortieren, sortierungLesen, sortierungText, STANDARD_SORTIERUNG } from "./sortierung.ts";

const L = [
  { name: "Regression", faellig: 4, groesse: 7, geaendert_am: "2026-11-20T00:00:00Z", erstellt_am: "2026-11-01T00:00:00Z" },
  { name: "angst", faellig: 0, groesse: 14, geaendert_am: "2026-11-28T00:00:00Z", erstellt_am: "2026-11-03T00:00:00Z" },
  { name: "Bindung 10", faellig: 4, groesse: 6, geaendert_am: "2026-11-10T00:00:00Z", erstellt_am: "2026-11-02T00:00:00Z" },
  { name: "Bindung 2", faellig: 1, groesse: 22, geaendert_am: "2026-11-01T00:00:00Z", erstellt_am: "2026-11-30T00:00:00Z" },
];
const namen = (l: typeof L) => l.map((x) => x.name);

test("Sortierung: Fällig zuerst ist Standard, Gleichstand nach Name", () => {
  assert.deepEqual(namen(sortieren(L, STANDARD_SORTIERUNG)), ["Bindung 10", "Regression", "Bindung 2", "angst"]);
});

test("Sortierung: Name A bis Z ohne Groß und Klein, Zahlen natürlich; zweiter Klick dreht um", () => {
  const s = klick(STANDARD_SORTIERUNG, "name");
  assert.deepEqual(namen(sortieren(L, s)), ["angst", "Bindung 2", "Bindung 10", "Regression"]);
  assert.deepEqual(namen(sortieren(L, klick(s, "name"))), ["Regression", "Bindung 10", "Bindung 2", "angst"]);
});

test("Sortierung: Größe, bearbeitet, erstellt", () => {
  assert.deepEqual(namen(sortieren(L, { art: "groesse", auf: false })), ["Bindung 2", "angst", "Regression", "Bindung 10"]);
  assert.deepEqual(namen(sortieren(L, { art: "bearbeitet", auf: false }))[0], "angst");
  assert.deepEqual(namen(sortieren(L, { art: "erstellt", auf: true }))[0], "Regression");
});

test("Sortierung: als Text speichern und lesen", () => {
  assert.deepEqual(sortierungLesen(sortierungText({ art: "groesse", auf: true })), { art: "groesse", auf: true });
  assert.deepEqual(sortierungLesen("quatsch:auf"), STANDARD_SORTIERUNG);
  assert.deepEqual(sortierungLesen(null), STANDARD_SORTIERUNG);
});
