import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alsKarte,
  bewerten,
  bewertungLesen,
  einstellungenLesen,
  fragenLesen,
  fragenZusammenfuehren,
  normalisieren,
  optionenMischen,
  podcastLesen,
  quizHaengt,
  quizLesen,
  quizStatus,
  schwaechen,
  versuchAntwortenLesen,
  type QuizFrage,
} from "./quiz.ts";

const antwort = JSON.stringify({
  titel: "Statistik",
  fragen: [
    { typ: "mc", frage: "Was ist der Median?", optionen: ["Mitte", "Mittel", "Modus", "Spanne"], richtig: 0, thema: "Lagemaße" },
    { typ: "wf", frage: "Die Varianz ist nie negativ.", richtig: true },
    { typ: "luecke", frage: "Die ___ misst die Streuung.", loesung: "Standardabweichung" },
    { typ: "zuordnen", frage: "Ordne zu", paare: [{ links: "Mittelwert", rechts: "Summe/n" }, { links: "Median", rechts: "Mitte" }] },
    { typ: "frei", frage: "Erkläre Korrelation.", musterloesung: "Zusammenhang zweier Variablen", kernpunkte: ["Zusammenhang", "kein Kausalschluss"] },
    { typ: "mc", frage: "kaputt", optionen: ["a"], richtig: 3 },
    { typ: "zauber", frage: "?" },
  ],
});

test("quizLesen: gültige Fragen aller Typen, ungültige verworfen", () => {
  const q = quizLesen(antwort);
  assert.equal(q.titel, "Statistik");
  assert.deepEqual(q.fragen.map((f) => f.typ), ["mc", "wf", "luecke", "zuordnen", "frei"]);
  assert.ok(q.fragen.every((f) => f.id));
  assert.equal(new Set(q.fragen.map((f) => f.id)).size, 5);
});

test("bewerten: lokal, Lückentext tolerant", () => {
  const [mc, wf, luecke, zuordnen, frei] = quizLesen(antwort).fragen;
  // quizLesen mischt die MC-Optionen, darum über den Inhalt statt über Index 0 prüfen
  assert.ok(mc.typ === "mc");
  assert.equal(mc.optionen[mc.richtig], "Mitte");
  assert.equal(bewerten(mc, mc.richtig)?.richtig, true);
  assert.equal(bewerten(mc, (mc.richtig + 1) % mc.optionen.length)?.punkte, 0);
  assert.equal(bewerten(wf, false)?.richtig, false);
  assert.equal(bewerten(luecke, "die standardabweichnug")?.richtig, true);
  assert.equal(bewerten(luecke, "Varianz")?.richtig, false);
  assert.equal(bewerten(zuordnen, [0, 1])?.punkte, 1);
  assert.equal(bewerten(zuordnen, [1, 1])?.punkte, 0.5);
  assert.equal(bewerten(frei, "x"), null);
});

test("optionenMischen: richtige Option bleibt, landet auf allen Plätzen", () => {
  const frage: QuizFrage = { id: "x", frage: "f", erklaerung: "", beleg: "", thema: "t", typ: "mc", optionen: ["A", "B", "C", "D"], richtig: 0 };
  const plaetze = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const g = optionenMischen(frage);
    assert.ok(g.typ === "mc");
    assert.equal(g.optionen[g.richtig], "A"); // richtige Antwort bleibt dieselbe
    assert.equal([...g.optionen].sort().join(""), "ABCD"); // keine Option verloren oder doppelt
    plaetze.add(g.richtig);
  }
  assert.deepEqual([...plaetze].sort((a, b) => a - b), [0, 1, 2, 3]); // über viele Durchläufe alle Positionen
  // Nicht-MC-Fragen bleiben unverändert
  const wf: QuizFrage = { id: "y", frage: "f", erklaerung: "", beleg: "", thema: "t", typ: "wf", richtig: true };
  assert.equal(optionenMischen(wf), wf);
});

test("Tipp: lesen und alte Fragen ohne Tipp funktionieren", () => {
  const mit = quizLesen(JSON.stringify({ fragen: [{ typ: "wf", frage: "A ist B.", richtig: true, tipp: "Denk an die Definition." }] }));
  assert.equal(mit.fragen[0].tipp, "Denk an die Definition.");
  const ohne = fragenLesen([{ id: "a1", typ: "wf", frage: "C ist D.", richtig: false }]); // alte gespeicherte Frage
  assert.equal(ohne.length, 1);
  assert.equal(ohne[0].tipp, "");
});

test("versuchAntwortenLesen: tippGenutzt nur bei true merken", () => {
  const a = versuchAntwortenLesen([
    { frageId: "f1", punkte: 1, tippGenutzt: true },
    { frageId: "f2", punkte: 0 },
    { frageId: "f3", punkte: 0.5, tippGenutzt: false },
  ]);
  assert.equal(a[0].tippGenutzt, true);
  assert.equal(a[1].tippGenutzt, undefined);
  assert.equal(a[2].tippGenutzt, undefined);
});

test("bewertungLesen rundet auf 0 / 0,5 / 1", () => {
  assert.equal(bewertungLesen('{"punkte":0.6,"feedback":"ok"}').punkte, 0.5);
  assert.equal(bewertungLesen('{"punkte":1}').richtig, true);
  assert.equal(bewertungLesen("Unsinn").punkte, 0);
});

test("schwaechen: letzte Antwort falsch oder 2 von 3", () => {
  const f = quizLesen(antwort).fragen as QuizFrage[];
  const s = schwaechen(f, [{ antworten: [{ frageId: f[0].id, punkte: 0 }, { frageId: f[1].id, punkte: 1 }] }, { antworten: [{ frageId: f[1].id, punkte: 0 }] }]);
  assert.deepEqual(s.fragen, [f[0].id]);
  assert.deepEqual(s.themen, ["Lagemaße"]);
});

test("einstellungenLesen begrenzt Werte", () => {
  assert.deepEqual(einstellungenLesen({ anzahl: 99, typen: ["mc", "quatsch"] }), { anzahl: 30, schwierigkeit: "mittel", typen: ["mc"], fokus: "" });
  assert.equal(einstellungenLesen({}).typen.length, 4);
});

test("einstellungenLesen: Fokus lesen, kürzen, fehlender Wert", () => {
  assert.equal(einstellungenLesen({ fokus: "  Rekursion, Laufzeit  " }).fokus, "Rekursion, Laufzeit");
  assert.equal(einstellungenLesen({ fokus: "x".repeat(400) }).fokus.length, 300); // auf 300 gekürzt
  assert.equal(einstellungenLesen({}).fokus, ""); // fehlender Wert → leer
  assert.equal(einstellungenLesen({ fokus: 42 }).fokus, ""); // Nicht-String → leer
});

test("normalisieren und alsKarte", () => {
  assert.equal(normalisieren("Die Größe!"), "grosse");
  const wf = quizLesen(antwort).fragen[1];
  assert.match(alsKarte(wf).vorderseite, /^Wahr oder falsch/);
});

test("podcastLesen teilt lange Beiträge", () => {
  const lang = "Das ist ein Satz. ".repeat(60);
  const p = podcastLesen(JSON.stringify({ titel: "T", segmente: [{ sprecher: 2, text: lang }, { sprecher: 7, text: "Hallo" }] }));
  assert.ok(p.segmente.length >= 3);
  assert.ok(p.segmente.every((s) => s.text.length <= 700));
  assert.equal(p.segmente.at(-1)?.sprecher, 1);
});

test("quizHaengt / quizStatus: in_bearbeitung älter als 6 Minuten gilt als Fehler", () => {
  const jetzt = 10 * 60 * 1000;
  const frisch = new Date(jetzt - 60_000).toISOString();
  const alt = new Date(jetzt - 7 * 60_000).toISOString();
  assert.equal(quizHaengt({ status: "fertig", gestartet_am: null }, jetzt), false);
  assert.equal(quizHaengt({ status: "in_bearbeitung", gestartet_am: null }, jetzt), false);
  assert.equal(quizHaengt({ status: "in_bearbeitung", gestartet_am: frisch }, jetzt), false);
  assert.equal(quizHaengt({ status: "in_bearbeitung", gestartet_am: alt }, jetzt), true);
  assert.equal(quizStatus({ status: "in_bearbeitung", gestartet_am: alt }, jetzt), "fehler");
  assert.equal(quizStatus({ status: "in_bearbeitung", gestartet_am: frisch }, jetzt), "in_bearbeitung");
  assert.equal(quizStatus({ status: "fertig", gestartet_am: null }, jetzt), "fertig");
});

test("fragenZusammenfuehren: Duplikate entfernen, auf anzahl kürzen", () => {
  const mk = (frage: string): QuizFrage => ({ id: frage, frage, erklaerung: "", beleg: "", thema: "t", tipp: "", typ: "wf", richtig: true });
  const a = [mk("Was ist X?"), mk("Was ist Y?")];
  const b = [mk("was ist x?"), mk("Was ist Z?")]; // erstes ist ein Duplikat (normalisiert gleich)
  assert.deepEqual(fragenZusammenfuehren([a, b], 10).map((f) => f.frage), ["Was ist X?", "Was ist Y?", "Was ist Z?"]);
  assert.equal(fragenZusammenfuehren([a, b], 2).length, 2); // auf anzahl gekürzt
});

test("abgeschnittene Antworten werden gerettet", () => {
  const podcast = '{"titel":"Statistik \\"kurz\\"","segmente":[{"sprecher":1,"text":"Hallo, heute: Lagemaße."},{"sprecher":2,"text":"Was ist der Median, {genau}?"},{"sprecher":1,"text":"Der mittlere Wert."},{"sprecher":2,"text":"Und der Mo';
  const p = podcastLesen(podcast);
  assert.equal(p.titel, 'Statistik "kurz"');
  assert.equal(p.segmente.length, 3);
  assert.equal(p.segmente[1].text, "Was ist der Median, {genau}?");
  const quiz = '{"titel":"T","fragen":[{"typ":"wf","frage":"A ist B.","richtig":true},{"typ":"wf","frage":"C ist';
  assert.equal(quizLesen(quiz).fragen.length, 1);
});
