import { test } from "node:test";
import assert from "node:assert/strict";
import { istAlteRegel, naechsteTermine, regelGueltig, regelLesen, regelText, tagVerschieben, zeitpunktVerschieben } from "./wiederholung.ts";

test("regelLesen: neues Format, altes Format und Unsinn", () => {
  assert.deepEqual(regelLesen("jede:1:woche"), { anzahl: 1, einheit: "woche" });
  assert.deepEqual(regelLesen("jede:2:monat"), { anzahl: 2, einheit: "monat" });
  assert.equal(regelLesen("woechentlich_bis_2027-01-31"), null);
  assert.equal(regelLesen("jede:0:tag"), null);
  assert.equal(regelLesen("jede:1:jahr"), null);
  assert.equal(regelLesen(null), null);
  assert.equal(regelGueltig(""), true);
  assert.equal(regelGueltig("woechentlich_bis_2027-01-31"), false, "altes Format wird nicht neu gesetzt");
  assert.equal(istAlteRegel("woechentlich_bis_2027-01-31"), true);
});

test("regelText", () => {
  assert.equal(regelText("jede:1:woche"), "wöchentlich");
  assert.equal(regelText("jede:3:tag"), "alle 3 Tage");
  assert.equal(regelText("woechentlich_bis_2027-01-31"), "wöchentlich bis 31.1.2027");
  assert.equal(regelText(null), null);
});

test("tagVerschieben: Tage, Wochen, Monate mit Monatsende und Schaltjahr", () => {
  assert.equal(tagVerschieben("2026-12-28", { anzahl: 1, einheit: "woche" }), "2027-01-04");
  assert.equal(tagVerschieben("2026-12-31", { anzahl: 1, einheit: "tag" }), "2027-01-01");
  assert.equal(tagVerschieben("2027-01-31", { anzahl: 1, einheit: "monat" }), "2027-02-28");
  assert.equal(tagVerschieben("2028-01-31", { anzahl: 1, einheit: "monat" }), "2028-02-29");
  assert.equal(tagVerschieben("2026-11-15", { anzahl: 2, einheit: "monat" }), "2027-01-15");
});

test("zeitpunktVerschieben hält die Berliner Uhrzeit über die Zeitumstellung", () => {
  // Fr 26.3.2027 14:00 MEZ → Fr 2.4.2027 14:00 MESZ
  assert.equal(zeitpunktVerschieben("2027-03-26T13:00:00Z", { anzahl: 1, einheit: "woche" }), "2027-04-02T12:00:00.000Z");
  // Fr 29.10.2027 23:59 MESZ → Fr 5.11.2027 23:59 MEZ
  assert.equal(zeitpunktVerschieben("2027-10-29T21:59:00Z", { anzahl: 1, einheit: "woche" }), "2027-11-05T22:59:00.000Z");
  // Tag der Umstellung selbst: So 28.3.2027 10:00 MESZ → So 4.4.2027 10:00 MESZ
  assert.equal(zeitpunktVerschieben("2027-03-28T08:00:00Z", { anzahl: 1, einheit: "woche" }), "2027-04-04T08:00:00.000Z");
});

test("naechsteTermine: jeden Montag, Deadline Freitag", () => {
  const n = naechsteTermine(
    { faellig_am: "2026-12-18T13:00:00Z", selbst_bis: null, bearbeitung_von: "2026-12-14", bearbeitung_bis: "2026-12-18" },
    { anzahl: 1, einheit: "woche" },
  );
  assert.deepEqual(n, { faellig_am: "2026-12-25T13:00:00.000Z", selbst_bis: null, bearbeitung_von: "2026-12-21", bearbeitung_bis: "2026-12-25" });
});

test("Wiederholung am Berliner Umstellungstag erhält den Kalendertag und die Sekunden", () => {
  const regel = { anzahl: 1, einheit: "tag" } as const;
  assert.equal(zeitpunktVerschieben("2027-03-27T22:30:45.123Z", regel), "2027-03-28T21:30:45.123Z");
  assert.equal(zeitpunktVerschieben("2027-03-27T01:30:00Z", regel), "2027-03-28T01:30:00.000Z");
  assert.equal(zeitpunktVerschieben("2027-10-30T00:30:00Z", regel), "2027-10-31T00:30:00.000Z");
});
