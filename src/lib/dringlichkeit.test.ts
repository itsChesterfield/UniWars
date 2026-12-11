import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufgabe } from "./aufgabe.ts";
import { dringlichkeit, dringlichkeitGrund, dringlichkeitTeile, nachDringlichkeit, restarbeitStunden, tageUebrig, ueberlast } from "./dringlichkeit.ts";

// Montag, 14.12.2026, 10:00 Uhr in Berlin
const montag = new Date("2026-12-14T09:00:00Z");

function aufgabe(teil: Partial<Aufgabe>): Aufgabe {
  return {
    quelle: "todo", id: "x", art: "AUFGABE", titel: "Aufgabe", fachId: "f", fertigBis: null, selbstBis: null,
    bearbeitungVon: null, bearbeitungBis: null, zeitschaetzungMin: null, wichtigkeit: "MITTEL",
    unteraufgaben: { gesamt: 0, erledigt: 0 }, gewichtung: null, note: null, noteId: null,
    erstelltAm: "2026-12-14T08:00:00Z", erledigt: false, erledigtAm: null, istUnteraufgabe: false,
    raum: null, dauerMinuten: null, wiederholRegel: null, deadlineTyp: null, ...teil,
  };
}

// Die vier Beispiele aus Konzept 5.4
const hausarbeit = aufgabe({
  id: "h", titel: "Hausarbeit", art: "ABGABE", quelle: "deadline", gewichtung: 40, zeitschaetzungMin: 360,
  selbstBis: "2026-12-15T12:00:00+01:00", fertigBis: "2026-12-20T23:59:00+01:00",
  bearbeitungVon: "2026-12-10", bearbeitungBis: "2026-12-15",
});
const uebungsblatt = aufgabe({
  id: "u", titel: "Übungsblatt", zeitschaetzungMin: 180, wichtigkeit: "HOCH",
  selbstBis: "2026-12-17T18:00:00+01:00", bearbeitungVon: "2026-12-14", bearbeitungBis: "2026-12-17",
});
const klausur = aufgabe({
  id: "k", titel: "Klausur", art: "PRUEFUNG", quelle: "pruefung", gewichtung: 60, zeitschaetzungMin: 600, wichtigkeit: "HOCH",
  fertigBis: "2027-01-03T09:00:00+01:00", bearbeitungVon: "2026-12-24", bearbeitungBis: "2027-01-02",
});
const skript = aufgabe({ id: "s", titel: "Skript zusammenfassen", fachId: null, erstelltAm: "2026-12-02T10:00:00+01:00" });

test("Konzept 5.4: Hausarbeit 108 Punkte", () => {
  const t = dringlichkeitTeile(hausarbeit, montag);
  assert.deepEqual(
    [t.zeitdruck, Math.round(t.naehe), t.puffer, t.wichtigkeit, t.zeitraum, t.note, t.alter],
    [50, 17, 0, 15, 10, 16, 0],
  );
  assert.equal(Math.round(dringlichkeit(hausarbeit, montag)), 108);
});

test("Konzept 5.4: Übungsblatt 69 Punkte", () => {
  const t = dringlichkeitTeile(uebungsblatt, montag);
  assert.deepEqual([Math.round(t.zeitdruck), Math.round(t.naehe), t.wichtigkeit, t.zeitraum, t.note], [17, 12, 30, 10, 0]);
  assert.equal(Math.round(dringlichkeit(uebungsblatt, montag)), 69);
});

test("Konzept 5.4: Klausur 47 Punkte", () => {
  const t = dringlichkeitTeile(klausur, montag);
  assert.deepEqual([Math.round(t.zeitdruck), t.naehe, t.wichtigkeit, t.zeitraum, t.note], [8, 0, 30, -15, 24]);
  assert.equal(Math.round(dringlichkeit(klausur, montag)), 47);
});

test("Konzept 5.4: Skript zusammenfassen 27 Punkte", () => {
  const t = dringlichkeitTeile(skript, montag);
  assert.deepEqual([t.zeitdruck, t.naehe, t.wichtigkeit, t.zeitraum, t.alter], [0, 0, 15, 0, 12]);
  assert.equal(Math.round(dringlichkeit(skript, montag)), 27);
});

test("Konzept 5.4: Mit Überlast 5 h pro Tag steigt der Zeitdruck des Übungsblatts auf 28", () => {
  assert.equal(Math.round(dringlichkeitTeile(uebungsblatt, montag, 5 / 3).zeitdruck), 28);
});

test("ueberlast: Summe der Tagesbedarfe der laufenden und baldigen Aufgaben", () => {
  // Hausarbeit 6 h ÷ 1 Tag + Übungsblatt 3 h ÷ 3 Tage = 7 h; Klausur (in 20 Tagen, Zeitraum noch nicht) zählt nicht.
  assert.equal(ueberlast([hausarbeit, uebungsblatt, klausur, skript], montag), 7 / 3);
  assert.equal(ueberlast([uebungsblatt], montag), 1, "mindestens 1");
  assert.equal(ueberlast([{ ...hausarbeit, erledigt: true }], montag), 1, "erledigte zählen nicht");
});

test("nachDringlichkeit: Reihenfolge der Beispiele", () => {
  assert.deepEqual(nachDringlichkeit([skript, klausur, uebungsblatt, hausarbeit], montag).map((a) => a.id), ["h", "u", "k", "s"]);
});

test("Restarbeit: Zeitschätzung mal offener Anteil, sonst 30 Minuten pro offene Unteraufgabe, sonst 0", () => {
  assert.equal(restarbeitStunden(aufgabe({ zeitschaetzungMin: 300, unteraufgaben: { gesamt: 5, erledigt: 3 } })), 2);
  assert.equal(restarbeitStunden(aufgabe({ unteraufgaben: { gesamt: 4, erledigt: 1 } })), 1.5);
  assert.equal(restarbeitStunden(aufgabe({})), 0);
  assert.equal(restarbeitStunden(aufgabe({ zeitschaetzungMin: 120, unteraufgaben: { gesamt: 2, erledigt: 2 } })), 0);
});

test("Ohne Zeitschätzung und ohne Unteraufgaben gibt es keinen Zeitdruck", () => {
  const a = aufgabe({ selbstBis: "2026-12-15T12:00:00+01:00" });
  assert.equal(dringlichkeitTeile(a, montag).zeitdruck, 0);
});

test("T ist mindestens 1: am Tag selbst und danach", () => {
  assert.equal(tageUebrig(aufgabe({ fertigBis: "2026-12-14T23:00:00+01:00" }), montag), 1);
  assert.equal(tageUebrig(aufgabe({ fertigBis: "2026-12-10T12:00:00+01:00" }), montag), 1);
  const vorbei = aufgabe({ fertigBis: "2026-12-10T12:00:00+01:00", zeitschaetzungMin: 60 });
  const t = dringlichkeitTeile(vorbei, montag);
  assert.equal(Math.round(t.naehe * 100) / 100, Math.round(20 * (13 / 14) ** 2 * 100) / 100);
  assert.ok(Number.isFinite(t.zeitdruck));
});

test("T nimmt die eigene Deadline vor der echten und dem Zeitraumende", () => {
  assert.equal(tageUebrig(aufgabe({ selbstBis: "2026-12-16T12:00:00+01:00", fertigBis: "2026-12-20T12:00:00+01:00" }), montag), 2);
  assert.equal(tageUebrig(aufgabe({ fertigBis: "2026-12-20T12:00:00+01:00", bearbeitungBis: "2026-12-16" }), montag), 6);
  assert.equal(tageUebrig(aufgabe({ bearbeitungBis: "2026-12-18" }), montag), 4);
  assert.equal(tageUebrig(aufgabe({}), montag), null);
});

test("Nähe nur bis 14 Tage", () => {
  assert.equal(dringlichkeitTeile(aufgabe({ fertigBis: "2026-12-28T12:00:00+01:00" }), montag).naehe, 0);
  assert.ok(dringlichkeitTeile(aufgabe({ fertigBis: "2026-12-27T12:00:00+01:00" }), montag).naehe > 0);
});

test("Zeitraum: vor Beginn −15, läuft +10, vorbei 0", () => {
  assert.equal(dringlichkeitTeile(aufgabe({ bearbeitungVon: "2026-12-15", bearbeitungBis: "2026-12-20" }), montag).zeitraum, -15);
  assert.equal(dringlichkeitTeile(aufgabe({ bearbeitungVon: "2026-12-14", bearbeitungBis: "2026-12-14" }), montag).zeitraum, 10);
  assert.equal(dringlichkeitTeile(aufgabe({ bearbeitungVon: "2026-12-01", bearbeitungBis: "2026-12-13" }), montag).zeitraum, 0);
});

test("Puffer aufgebraucht: eigene Deadline vorbei, echte noch nicht", () => {
  const a = aufgabe({ selbstBis: "2026-12-13T12:00:00+01:00", fertigBis: "2026-12-16T12:00:00+01:00" });
  assert.equal(dringlichkeitTeile(a, montag).puffer, 10);
  assert.equal(dringlichkeitTeile({ ...a, fertigBis: "2026-12-13T18:00:00+01:00" }, montag).puffer, 0);
});

test("Note: 40 × Gewichtung, mindestens 5, nur Abgabe und Prüfung", () => {
  assert.equal(dringlichkeitTeile(aufgabe({ art: "ABGABE", gewichtung: 5 }), montag).note, 5);
  assert.equal(dringlichkeitTeile(aufgabe({ art: "PRUEFUNG", gewichtung: null }), montag).note, 5);
  assert.equal(dringlichkeitTeile(aufgabe({ art: "PRUEFUNG", gewichtung: 100 }), montag).note, 40);
  assert.equal(dringlichkeitTeile(aufgabe({ art: "AUFGABE", gewichtung: 100 }), montag).note, 0);
});

test("Alter: höchstens 20 und nur ohne jedes Datum", () => {
  assert.equal(dringlichkeitTeile(aufgabe({ erstelltAm: "2026-10-01T10:00:00+02:00" }), montag).alter, 20);
  assert.equal(dringlichkeitTeile(aufgabe({ erstelltAm: "2026-10-01T10:00:00+02:00", bearbeitungBis: "2026-12-20" }), montag).alter, 0);
});

test("Grund: die zwei größten Teile in Worten", () => {
  // Hausarbeit: 6 h bis morgen (eigene Deadline), Note 40 %
  assert.deepEqual(dringlichkeitGrund(hausarbeit, montag), ["6 h Arbeit bis morgen", "40 % der Note"]);
  // Klausur: als wichtig markiert (30) vor Note 60 % (24), Lernzeitraum beginnt erst
  assert.deepEqual(dringlichkeitGrund(klausur, montag), ["als wichtig markiert", "60 % der Note"]);
  // Skript ohne Datum: liegt seit 12 Tagen
  assert.deepEqual(dringlichkeitGrund(skript, montag), ["liegt seit 12 Tagen"]);
  // Nichts Besonderes: kein Grund
  assert.deepEqual(dringlichkeitGrund(aufgabe({}), montag), []);
});
