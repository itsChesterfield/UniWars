import { test } from "node:test";
import assert from "node:assert/strict";
import { abrufFuer, abstand, klartext, luecke, normal, vorschlagFrei, vorschlagLuecke } from "./abruf.ts";
import { reife } from "./wiederholung.ts";

const lang = "Angst vor Situationen, aus denen eine Flucht schwierig wäre oder keine Hilfe verfügbar ist.";

test("Abruf: Lücke nimmt das wichtigste Wort aus der Antwort", () => {
  const l = luecke(lang);
  assert.ok(l);
  assert.equal(l.vor + l.wort + l.nach, lang);
  assert.equal(l.wort, "Situationen");
});

test("Abruf: kurze Antworten bekommen keine Lücke", () => {
  assert.equal(luecke("Zuverlässigkeit."), null);
  assert.equal(luecke("Die Gültigkeit"), null);
});

test("Abruf: Markdown wird für die Lücke zu Text", () => {
  assert.equal(klartext("**Vermeidung**: senkt die *Angst* kurzfristig\n- [Link](http://x)"), "Vermeidung: senkt die Angst kurzfristig Link");
});

test("Abruf: Automatisch folgt dem Lernstand (Sitzt ab 7 Tagen)", () => {
  const k = (iv: number, gelernt: string | null) => ({ intervall_tage: iv, zuletzt_gelernt: gelernt, rueckseite: lang });
  assert.equal(abrufFuer("auto", k(0, null)), "umdrehen");
  assert.equal(abrufFuer("auto", k(0, "2026-12-01")), "umdrehen");
  assert.equal(abrufFuer("auto", k(3, "2026-12-01")), "luecke");
  assert.equal(abrufFuer("auto", k(7, "2026-12-01")), "frei");
  assert.equal(reife({ intervall_tage: 6, zuletzt_gelernt: "x" }), "jung");
  assert.equal(reife({ intervall_tage: 7, zuletzt_gelernt: "x" }), "sicher");
});

test("Abruf: Lücke ohne passende Antwort wird Frei abrufen, feste Wahl bleibt", () => {
  assert.equal(abrufFuer("luecke", { intervall_tage: 0, zuletzt_gelernt: null, rueckseite: "Ja." }), "frei");
  assert.equal(abrufFuer("umdrehen", { intervall_tage: 30, zuletzt_gelernt: "x", rueckseite: lang }), "umdrehen");
});

test("Abruf: Vorschlag bei der Lücke", () => {
  assert.equal(vorschlagLuecke("Situationen", "Situationen"), 3);
  assert.equal(vorschlagLuecke("  situationen ", "Situationen"), 3);
  assert.equal(vorschlagLuecke("Situationnen", "Situationen"), 2);
  assert.equal(vorschlagLuecke("Situtionen", "Situationen"), 2);
  assert.equal(vorschlagLuecke("Orte", "Situationen"), 1);
  assert.equal(vorschlagLuecke("", "Situationen"), 1);
  assert.equal(vorschlagLuecke("Grösse", "Größe"), 3);
  assert.equal(vorschlagLuecke("Strasse", "Straße"), 3);
});

test("Abruf: Vorschlag bei Frei abrufen", () => {
  const soll = "Vermeidung: Sie senkt die Angst kurzfristig und verhindert korrigierende Erfahrungen.";
  assert.equal(vorschlagFrei("Vermeidung senkt kurzfristig die Angst, verhindert korrigierende Erfahrungen", soll), 3);
  assert.equal(vorschlagFrei("korrigierende Erfahrungen", soll), 2);
  assert.equal(vorschlagFrei("weiß nicht", soll), 1);
  assert.equal(vorschlagFrei("", soll), 1);
});

test("Abruf: Hilfsfunktionen", () => {
  assert.equal(normal("Größe, Übel!"), "grosse ubel");
  assert.equal(abstand("kitten", "sitting"), 3);
  assert.equal(abstand("", "abc"), 3);
});

test("Wiederholung: Karten, die nicht sitzen wollen, ab drei Mal vergessen", async () => {
  const { willNichtSitzen, bewerten } = await import("./wiederholung.ts");
  assert.equal(willNichtSitzen({ fehler: 2 }), false);
  assert.equal(willNichtSitzen({ fehler: 3 }), true);
  // neue Karten zählen nicht als vergessen
  assert.equal(bewerten({ intervall_tage: 0, leichtigkeit: 2.5, wiederholungen: 0, fehler: 0 }, 1).fehler, 0);
  assert.equal(bewerten({ intervall_tage: 9, leichtigkeit: 2.5, wiederholungen: 3, fehler: 2 }, 1).fehler, 3);
});
