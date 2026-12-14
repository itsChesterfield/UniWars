import { test } from "node:test";
import assert from "node:assert/strict";
import { rundenLesen, rundenMeta, rundenSchluessel } from "./runden.ts";
import { abschliessen, flowBeenden, startZustand, starten } from "./timer.ts";

const E = { fokus: 25, kurzePause: 5, langePause: 15, runden: 4, ton: false };

test("rundenSchluessel: je Kalendertag", () => {
  assert.equal(rundenSchluessel(new Date(2026, 11, 1, 23, 59)), "universe-ws-runden-2026-12-01");
});

test("rundenLesen: kaputtes und Fremdes fällt weg", () => {
  assert.deepEqual(rundenLesen("x"), []);
  assert.deepEqual(rundenLesen(null), []);
  const gut = { ziel: "Lesen", fachId: null, minuten: 25, ergebnis: "ja", um: 1 };
  assert.deepEqual(rundenLesen(JSON.stringify([gut, { ziel: 3 }, { ...gut, ergebnis: "vielleicht" }])), [gut]);
});

test("rundenMeta: Fach, Minuten, Ergebnis", () => {
  assert.equal(rundenMeta({ ziel: "a", fachId: "f", minuten: 25, ergebnis: "teilweise", um: 0 }, "Methodenlehre"), "Methodenlehre, 25 min, teilweise");
  assert.equal(rundenMeta({ ziel: "a", fachId: null, minuten: 25, ergebnis: "nein", um: 0 }, null), "Allgemein, 25 min, noch nicht");
});

test("abschliessen: Ziel wird zur Rückfrage und für die nächste Runde geleert", () => {
  const z = { ...starten(startZustand(E, "f1"), 0), ziel: "  Kapitel 3 lesen " };
  const { zustand } = abschliessen(z);
  assert.deepEqual(zustand.zielFrage, { ziel: "Kapitel 3 lesen", fachId: "f1", minuten: 25 });
  assert.equal(zustand.ziel, null);
});

test("abschliessen: ohne Ziel keine Rückfrage", () => {
  const { zustand } = abschliessen(starten(startZustand(E, null), 0));
  assert.equal(zustand.zielFrage ?? null, null);
});

test("flowBeenden: Ziel mit der gelaufenen Zeit", () => {
  const z = { ...starten({ ...startZustand(E, null), flow: true, dauerMs: 0, restMs: 0 }, 0), ziel: "Üben" };
  const { zustand } = flowBeenden(z, 30 * 60_000);
  assert.equal(zustand.zielFrage?.ziel, "Üben");
  assert.equal(zustand.zielFrage?.minuten, 30);
});

test("starten: neue Fokus-Runde schließt die Frage zur letzten Aufgabe (FEA-183)", () => {
  const aufgabe = { typ: "todo" as const, id: "a1", titel: "Projekt Management" };
  const { zustand: pause } = abschliessen({ ...starten(startZustand(E, null), 0), aufgabe });
  assert.deepEqual(pause.frage, aufgabe);
  // In der Pause bleibt die Frage stehen
  assert.deepEqual(starten({ ...pause, laeuft: false }, 1).frage, aufgabe);
  const fokus = { ...pause, laeuft: false, modus: "fokus" as const };
  assert.equal(starten(fokus, 2).frage, null);
});
