import { test } from "node:test";
import assert from "node:assert/strict";
import { abendFrei, abendZeigen, abgabeSatz, dauerText, mitLokalen } from "./freude.ts";

const JETZT = new Date("2026-12-04T10:51:00Z");

test("Abgabe raus: Satz mit der Luft bis zur Frist", () => {
  assert.equal(abgabeSatz("2026-12-04T13:00:00Z", JETZT, true), "Als abgegeben markiert, 2 Std. 9 Min. vor der Frist.");
  assert.equal(abgabeSatz("2026-12-04T11:36:00Z", JETZT, true), "Als abgegeben markiert, 45 Min. vor der Frist.");
  assert.equal(abgabeSatz("2026-12-04T10:51:30Z", JETZT, false), "Erledigt, kurz vor der Frist.");
  assert.equal(abgabeSatz("2026-12-04T10:00:00Z", JETZT, true), "Als abgegeben markiert, nach der Frist.");
  assert.equal(dauerText(3 * 3_600_000), "3 Std.");
});

test("Freier Abend: erst ab 16 Uhr und nur, wenn nichts mehr offen ist", () => {
  const leer = { termineOffen: 0, fristenOffen: 0, kartenFaellig: 0 };
  assert.equal(abendFrei({ stunde: 17.5, ...leer }), true);
  assert.equal(abendFrei({ stunde: 15.9, ...leer }), false);
  assert.equal(abendFrei({ stunde: null, ...leer }), false);
  assert.equal(abendFrei({ stunde: 18, ...leer, termineOffen: 1 }), false);
  assert.equal(abendFrei({ stunde: 18, ...leer, fristenOffen: 1 }), false);
  assert.equal(abendFrei({ stunde: 18, ...leer, kartenFaellig: 12 }), false);
  assert.equal(abendZeigen(true, "2026-12-03", "2026-12-04"), true);
  assert.equal(abendZeigen(true, "2026-12-04", "2026-12-04"), false, "höchstens einmal am Tag");
  assert.equal(abendZeigen(false, "", "2026-12-04"), false);
});

test("Lokal abgehakte Zeilen bleiben an ihrer Stelle, bis Rückgängig abläuft", () => {
  const z = (id: string) => ({ id });
  assert.deepEqual(mitLokalen([z("a"), z("c")], [{ zeile: z("b"), index: 1 }]).map((x) => x.id), ["a", "b", "c"]);
  assert.deepEqual(mitLokalen([z("a"), z("b")], [{ zeile: z("b"), index: 1 }]).map((x) => x.id), ["a", "b"], "noch vom Server geliefert: nicht doppelt");
  assert.deepEqual(mitLokalen([], [{ zeile: z("x"), index: 4 }]).map((x) => x.id), ["x"]);
});
