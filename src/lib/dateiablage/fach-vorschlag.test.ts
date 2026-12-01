import { test } from "node:test";
import assert from "node:assert/strict";
import { fachVorschlag, kuerzel } from "./fach-vorschlag.ts";

const F = [
  { id: "k", name: "Klinische Psychologie", themen: ["Angststörungen"] },
  { id: "m", name: "Methodenlehre" },
  { id: "e", name: "Entwicklungspsychologie des Kindes- und Jugendalters" },
];

test("kuerzel", () => {
  assert.equal(kuerzel("Klinische Psychologie"), "kp");
  assert.equal(kuerzel("Entwicklungspsychologie des Kindes- und Jugendalters"), "ekj");
});

test("fachVorschlag: Wort, Kürzel, Thema", () => {
  assert.deepEqual(fachVorschlag("Methodenlehre_Uebung3.pdf", F), { fachId: "m", fachName: "Methodenlehre", grund: "Im Dateinamen steht „Methodenlehre“." });
  assert.equal(fachVorschlag("KP_VL4_Folien.pdf", F)?.fachId, "k");
  assert.equal(fachVorschlag("Skript Angststörungen.pdf", F)?.grund, "„Angststörungen“ ist ein Thema in diesem Fach.");
  assert.equal(fachVorschlag("Klinische_psychologie_VL1.pdf", F)?.fachId, "k");
});

test("fachVorschlag: nichts oder Gleichstand ergibt keinen Vorschlag", () => {
  assert.equal(fachVorschlag("scan_0042.pdf", F), null);
  // „Psychologie“ steht nur in „Klinische Psychologie“ als eigenes Wort, „Entwicklungspsychologie“ beginnt anders
  assert.equal(fachVorschlag("psychologie.pdf", F)?.fachId, "k");
});
