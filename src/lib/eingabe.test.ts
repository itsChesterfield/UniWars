import { test } from "node:test";
import assert from "node:assert/strict";
import { anlegenText, artName, eingabeLesen, erkanntZeigen, fehlt, uhr } from "./eingabe.ts";

// Freitag, 4. Dezember 2026, 12:20 Uhr in Berlin
const jetzt = new Date("2026-12-04T11:20:00Z");
const faecher = [
  { id: "st", name: "Statistik" },
  { id: "bk", name: "Bodenkunde" },
  { id: "kp", name: "Klinische Psychologie" },
];
const lies = (t: string) => eingabeLesen(t, { faecher, jetzt });

test("Beispiel aus dem Entwurf: Klausur Statistik 4.2. 10 c.t. HS 3", () => {
  const e = lies("Klausur Statistik 4.2. 10 c.t. HS 3");
  assert.equal(e.art, "PRUEFUNG");
  assert.deepEqual(e.fach, { id: "st", name: "Statistik" });
  assert.equal(e.datum, "2027-02-04", "ohne Jahr: der nächste 4.2.");
  assert.equal(e.datumText, "Do 4. Feb.");
  assert.equal(uhr(e.von!), "10:15");
  assert.equal(e.ct, true);
  assert.equal(e.raum, "HS 3");
  assert.deepEqual(e.dauer, { minuten: 90, angenommen: true });
  assert.equal(uhr(e.bis!), "11:45");
  assert.equal(e.start, "2027-02-04T09:15:00.000Z");
  assert.equal(e.titel, "Klausur Statistik");
  assert.equal(anlegenText(e), "Klausur Statistik anlegen");
  assert.deepEqual(e.hinweise, ["c.t.: Beginn 10:15, eine Viertelstunde nach 10:00.", "Dauer 90 Min. angenommen."]);
});

test("Kürzel, Komposita, s.t. und Spannen", () => {
  const k = lies("Tutorium ST morgen 14 bis 16 Uhr Raum 1.23");
  assert.equal(k.art, "TERMIN");
  assert.equal(k.fach?.id, "st");
  assert.equal(k.titel, "Tutorium Statistik");
  assert.equal(k.datum, "2026-12-05");
  assert.deepEqual([uhr(k.von!), uhr(k.bis!)], ["14:00", "16:00"]);
  assert.deepEqual(k.dauer, { minuten: 120, angenommen: false });
  assert.equal(k.raum, "Raum 1.23");
  const c = lies("Vorlesung Bodenkunde Mi 10-12 c.t.");
  assert.equal(c.datum, "2026-12-09");
  assert.deepEqual([uhr(c.von!), uhr(c.bis!)], ["10:15", "11:45"]);
  const s = lies("Statistikklausur 12.2.27 8 s.t.");
  assert.equal(s.art, "PRUEFUNG");
  assert.equal(s.fach?.id, "st");
  assert.equal(s.datum, "2027-02-12");
  assert.equal(uhr(s.von!), "8:00");
  assert.equal(s.ct, false);
});

test("Abgabe ohne Uhrzeit gilt bis 23:59, nackte Zahlen sind keine Uhrzeit", () => {
  const a = lies("Protokoll 3 abgeben Fr");
  assert.equal(a.art, "ABGABE");
  assert.equal(a.datum, "2026-12-04", "Fr ist heute");
  assert.equal(a.von, null);
  assert.equal(a.start, "2026-12-04T22:59:00.000Z");
  assert.equal(a.titel, "Protokoll 3 abgeben");
  assert.equal(a.dauer, null);
  const n = lies("nächsten Fr Hausarbeit Kapitel 10");
  assert.equal(n.datum, "2026-12-11");
  assert.equal(n.von, null, "10 steht nicht am Datum");
  assert.equal(n.titel, "Hausarbeit Kapitel 10");
});

test("Benannte Monate, Fach über Wortanfang, Dauer, Aufgabe als Standard", () => {
  const b = lies("Referat Klin. Psych 20. Januar 90 Min.");
  assert.equal(b.datum, "2027-01-20");
  assert.equal(b.fach?.id, "kp", "„Psych“ ist der Anfang von „Psychologie“");
  assert.deepEqual(b.dauer, { minuten: 90, angenommen: false });
  const p = lies("Sprechstunde Klinische Psychologie übermorgen um 9");
  assert.equal(p.fach?.id, "kp");
  assert.equal(p.datum, "2026-12-06");
  assert.equal(uhr(p.von!), "9:00");
  assert.deepEqual(p.dauer, { minuten: 30, angenommen: true });
  const g = lies("Kapitel 3 lesen Bodenk online");
  assert.equal(g.art, "AUFGABE");
  assert.equal(g.fach?.id, "bk");
  assert.equal(g.raum, "online");
  assert.equal(g.datum, null);
  assert.equal(g.start, null);
  assert.equal(g.titel, "Kapitel 3 lesen Bodenk");
  const d = lies("Lernen 2 Std. heute");
  assert.deepEqual(d.dauer, { minuten: 120, angenommen: false });
  assert.equal(d.titel, "Lernen");
});

test("Wörter im Satz werden kein Datum, Räume kein Datum", () => {
  const s = lies("so lange lesen bis es sitzt");
  assert.equal(s.datum, null);
  const r = lies("Treffen R 2.101 heute 16 Uhr");
  assert.equal(r.raum, "R 2.101");
  assert.equal(r.datum, "2026-12-04");
  assert.equal(uhr(r.von!), "16:00");
});

test("Palette: wann Erkannt erscheint, Name der Art, was fehlt", () => {
  assert.equal(erkanntZeigen(lies("Statistik")), false, "nur ein Fach bleibt Suche");
  assert.equal(erkanntZeigen(lies("Folien morgen")), true);
  assert.equal(artName(lies("Klausur Statistik 4.2.")), "Klausur");
  assert.equal(artName(lies("Tutorium Statistik morgen 16 c.t.")), "Tutorium");
  assert.equal(artName(lies("Folien morgen")), "Aufgabe");
  assert.equal(fehlt(lies("Klausur Statistik 4.2. 10 c.t.")), null);
  assert.match(fehlt(lies("Klausur 4.2. 10 Uhr"))!, /Fach fehlt/);
  assert.match(fehlt(lies("Abgabe Protokoll Bodenkunde"))!, /Datum fehlt/);
  assert.equal(fehlt(lies("Aufgabe Folien lesen")), null, "Aufgabe geht auch ohne Datum");
});

test("Paket 4: „Übungsblatt 4 abgeben Freitag 14 Uhr Mathe“ ist eine Abgabe mit Fach und Datum", () => {
  const e = eingabeLesen("Übungsblatt 4 abgeben Freitag 14 Uhr Mathe", { faecher: [...faecher, { id: "ma", name: "Mathe" }], jetzt });
  assert.equal(e.art, "ABGABE");
  assert.deepEqual(e.fach, { id: "ma", name: "Mathe" });
  assert.equal(e.datum, "2026-12-04", "Freitag ist heute");
  assert.equal(e.start, "2026-12-04T13:00:00.000Z");
  assert.equal(lies("Hausarbeit abgeben nächsten Freitag").datum, "2026-12-11");
  assert.equal(lies("Treffen so gegen Abend").datum, null, "kleines „so“ bleibt Text");
});

test("Paket 5: Abgabe ohne Fach lässt sich nicht anlegen", () => {
  assert.equal(fehlt(lies("Protokoll abgeben morgen")), "Fach fehlt. Schreib den Namen des Fachs dazu.");
  assert.equal(fehlt(lies("Protokoll Statistik abgeben morgen")), null);
  assert.equal(fehlt(lies("Rückmeldung morgen")), null, "Frist ohne Fach bleibt erlaubt");
});

test("Prüfungsanmeldung bleibt eine Aufgabe und behält den Titel", () => {
  const e = lies("Prüfungsanmeldung");
  assert.equal(e.art, "AUFGABE");
  assert.equal(e.titel, "Prüfungsanmeldung");
});
