import { test } from "node:test";
import assert from "node:assert/strict";
import { naechsterSchritt, raumStand, raumUnter } from "./lernraum-schritt.ts";

const jetzt = new Date("2026-12-01T10:00:00Z");
const leer = { fachId: "f1", stapel: [], abgaben: [], pruefungen: [] };

test("naechsterSchritt: Karten vor Abgabe vor Prüfung vor Frage", () => {
  const r = {
    ...leer,
    stapel: [{ id: "s1", anzahl: 10, faellig: 2 }, { id: "s2", anzahl: 5, faellig: 6 }],
    abgaben: [{ id: "d", titel: "Exposé", faellig_am: "2026-12-02T09:00:00Z" }],
    pruefungen: [{ id: "p", titel: "Klausur", datum: "2026-12-10T09:00:00Z" }],
  };
  assert.deepEqual(naechsterSchritt(r, jetzt), { art: "karten", satz: "8 Karteikarten sind fällig.", knopf: "Karten lernen", href: "/karteikarten/s2" });
  assert.equal(naechsterSchritt({ ...r, stapel: [] }, jetzt).satz, "Exposé ist morgen fällig.");
  assert.equal(naechsterSchritt({ ...r, stapel: [], abgaben: [] }, jetzt).satz, "Klausur ist in 9 Tagen. Lass dich von Studio abfragen.");
  assert.equal(naechsterSchritt(leer, jetzt).art, "frage");
});

test("naechsterSchritt: ferne Abgaben und Prüfungen zählen nicht", () => {
  const r = { ...leer, abgaben: [{ id: "d", titel: "A", faellig_am: "2026-12-20T09:00:00Z" }], pruefungen: [{ id: "p", titel: "K", datum: "2027-02-01T09:00:00Z" }] };
  assert.equal(naechsterSchritt(r, jetzt).art, "frage");
});

test("raumStand und raumUnter", () => {
  assert.equal(raumStand({ stapel: [{ id: "s", anzahl: 10, faellig: 4 }] }), 0.6);
  assert.equal(raumStand({ stapel: [] }), 0);
  assert.equal(raumUnter({ ...leer, pruefungen: [{ id: "p", titel: "K", datum: "2026-12-15T09:00:00Z" }] }, jetzt), "Prüfung in 14 Tagen");
  assert.equal(raumUnter(leer, jetzt), "Keine Prüfung eingetragen");
});
