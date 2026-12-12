import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufgabe } from "./aufgabe.ts";
import { dringlichkeit, dringlichkeitGrund, dringlichkeitTeile, elternHeuteDran, nachDringlichkeit, restarbeitStunden, stufe, tageUebrig } from "./dringlichkeit.ts";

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

test("nachDringlichkeit: Reihenfolge der Beispiele", () => {
  assert.deepEqual(nachDringlichkeit([skript, klausur, uebungsblatt, hausarbeit], montag).map((a) => a.id), ["h", "u", "k", "s"]);
});

test("Restarbeit: Standard-Aufwand für Prüfung 20 h und Abgabe 5 h, mal offener Anteil der Themen", () => {
  assert.equal(restarbeitStunden(aufgabe({ art: "PRUEFUNG", quelle: "pruefung" })), 20);
  assert.equal(restarbeitStunden(aufgabe({ art: "ABGABE", quelle: "deadline" })), 5);
  assert.equal(restarbeitStunden(aufgabe({ art: "PRUEFUNG", quelle: "pruefung", unteraufgaben: { gesamt: 4, erledigt: 2 } })), 10);
  assert.equal(restarbeitStunden(aufgabe({ art: "PRUEFUNG", quelle: "pruefung", zeitschaetzungMin: 300 })), 5, "eigene Schätzung geht vor");
  assert.equal(restarbeitStunden(aufgabe({ art: "ABGABE", quelle: "deadline", istUnteraufgabe: true })), 0, "Unteraufgaben ohne Standard");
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
  // Hausarbeit: Abgabe in 6 Tagen (Stufe 2), 6 h bis morgen (eigene Deadline)
  assert.deepEqual(dringlichkeitGrund(hausarbeit, montag), ["Abgabe in 6 Tagen", "6 h Arbeit bis morgen"]);
  // Klausur: als wichtig markiert (30) vor Note 60 % (24), Lernzeitraum beginnt erst
  assert.deepEqual(dringlichkeitGrund(klausur, montag), ["als wichtig markiert", "60 % der Note"]);
  // Skript ohne Datum: liegt seit 12 Tagen
  assert.deepEqual(dringlichkeitGrund(skript, montag), ["liegt seit 12 Tagen"]);
  // Nichts Besonderes: kein Grund
  assert.deepEqual(dringlichkeitGrund(aufgabe({}), montag), []);
});

// Freitag, 11.12.2026, 13:00 Uhr in Berlin: die Lage aus Max' Rückmeldung
const freitag = new Date("2026-12-11T12:00:00Z");
const wad = aufgabe({ id: "wad", titel: "Abschluss Prüfung", art: "PRUEFUNG", quelle: "pruefung", gewichtung: 30, fertigBis: "2026-12-18T10:55:00+01:00", erstelltAm: "2026-12-11T10:56:00+01:00" });
const vortrag = aufgabe({ id: "vs", titel: "Verteilte Systeme Vortrag", wichtigkeit: "HOCH", fertigBis: "2026-12-12T19:00:00+01:00", bearbeitungVon: "2026-12-11" });
const wiederholen = aufgabe({ id: "wh", titel: "WAD Wiederholen", wichtigkeit: "HOCH", fertigBis: "2026-12-13T19:00:00+01:00" });

test("Stufen: heute dran, dann Prüfung in 14 und Abgabe in 7 Tagen, dann alles andere", () => {
  assert.equal(stufe(aufgabe({ fertigBis: "2026-12-11T18:00:00+01:00" }), freitag), 1, "heute fällig");
  assert.equal(stufe(aufgabe({ fertigBis: "2026-12-09T18:00:00+01:00" }), freitag), 1, "vor 2 Tagen fällig, noch nicht überfällig");
  assert.equal(stufe(aufgabe({ fertigBis: "2026-12-08T18:00:00+01:00" }), freitag), 3, "vor 3 Tagen: liegt in Überfällig");
  assert.equal(stufe(aufgabe({ selbstBis: "2026-12-11T20:00:00+01:00", fertigBis: "2026-12-20T12:00:00+01:00" }), freitag), 1, "eigene Deadline heute");
  assert.equal(stufe(wad, freitag), 2);
  assert.equal(stufe({ ...wad, fertigBis: "2026-12-25T10:00:00+01:00" }, freitag), 2, "Prüfung in 14 Tagen");
  assert.equal(stufe({ ...wad, fertigBis: "2026-12-26T10:00:00+01:00" }, freitag), 3, "Prüfung in 15 Tagen");
  assert.equal(stufe(aufgabe({ art: "ABGABE", quelle: "deadline", fertigBis: "2026-12-18T12:00:00+01:00" }), freitag), 2, "Abgabe in 7 Tagen");
  assert.equal(stufe(aufgabe({ art: "ABGABE", quelle: "deadline", fertigBis: "2026-12-19T12:00:00+01:00" }), freitag), 3, "Abgabe in 8 Tagen");
  assert.equal(stufe(vortrag, freitag), 3, "normale Aufgabe morgen");
});

test("Rückmeldung 11.12.: Prüfung in 7 Tagen vor der wichtigen Aufgabe morgen, heute Fälliges ganz oben", () => {
  assert.deepEqual(nachDringlichkeit([vortrag, wiederholen, wad], freitag).map((a) => a.id), ["wad", "vs", "wh"]);
  const heute = aufgabe({ id: "heute", titel: "Mail", wichtigkeit: "NIEDRIG", fertigBis: "2026-12-11T18:00:00+01:00" });
  assert.deepEqual(nachDringlichkeit([vortrag, wad, heute], freitag).map((a) => a.id), ["heute", "wad", "vs"]);
});

test("Unteraufgabe heute fällig hebt die Eltern in Stufe 1", () => {
  const abgabe = aufgabe({ id: "a", titel: "Hausarbeit", art: "ABGABE", quelle: "deadline", fertigBis: "2027-01-20T12:00:00+01:00" });
  const teil = aufgabe({ id: "t", titel: "Literatur", quelle: "deadline", fertigBis: "2026-12-11T12:00:00+01:00", istUnteraufgabe: true, eltern: "deadline:a" });
  assert.deepEqual([...elternHeuteDran([abgabe, teil], freitag)], ["deadline:a"]);
  assert.deepEqual(nachDringlichkeit([wad, abgabe], freitag, [wad, abgabe, teil]).map((a) => a.id), ["a", "wad"]);
  assert.deepEqual(dringlichkeitGrund(abgabe, freitag, elternHeuteDran([teil], freitag)), ["Unteraufgabe heute fällig"]);
  assert.equal(elternHeuteDran([{ ...teil, erledigt: true }], freitag).size, 0, "erledigt hebt nichts");
});

test("Ohne Überlast: jede Prüfung zählt mit ihrem eigenen Bedarf", () => {
  const sieben = { ...wad, id: "7" };
  const vierzehn = { ...wad, id: "14", fertigBis: "2026-12-25T10:55:00+01:00" };
  assert.equal(Math.round(dringlichkeitTeile(sieben, freitag).zeitdruck), 48);
  assert.equal(Math.round(dringlichkeitTeile(vierzehn, freitag).zeitdruck), 24);
});

test("Grund: Stufe zuerst, Standard-Aufwand als solcher erkennbar", () => {
  assert.deepEqual(dringlichkeitGrund(wad, freitag), ["Prüfung in 7 Tagen", "ca. 20 h Lernen (Standard)"]);
  assert.deepEqual(dringlichkeitGrund(aufgabe({ fertigBis: "2026-12-11T18:00:00+01:00", wichtigkeit: "HOCH" }), freitag), ["heute fällig", "als wichtig markiert"]);
  assert.deepEqual(dringlichkeitGrund(aufgabe({ fertigBis: "2026-12-10T18:00:00+01:00" }), freitag), ["fällig seit gestern"]);
  assert.deepEqual(dringlichkeitGrund(vortrag, freitag), ["als wichtig markiert", "fällig morgen"]);
});
