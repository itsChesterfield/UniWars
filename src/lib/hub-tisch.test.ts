import { test } from "node:test";
import assert from "node:assert/strict";
import { abstandText, datumZeile, fachKuerzel, mitDosis, vierzehnTage, mensaZeile, naechsterTermin, planFenster, restZeit, dauerLang, dazuOffen, hubSatz, jetztDran, jetztMeta, jetztStunde, kalenderwoche, kartenMinuten, minutenWort, pruefungsLeiste, sitztJeFach, tagesplan, uhrText, wochenRueckblick } from "./hub-tisch.ts";
import type { Ereignis } from "./hub-buehne.ts";
import { aufgabenAusZeilen } from "./aufgaben-liste.ts";

// Freitag, 4. Dezember 2026, 12:20 Uhr in Berlin (UTC+1)
const FR = new Date("2026-12-04T11:20:00Z");
const SA = new Date("2026-12-05T09:00:00Z");
const frist = (id: string, faellig: string, extra: Record<string, unknown> = {}) => ({ id, titel: `Frist ${id}`, faellig_am: faellig, erledigt: false, fach_id: "boden", typ: "ABGABE", ...extra });
const pruef = (id: string, datum: string, fach: string) => ({ id, titel: `Klausur ${id}`, datum, fach_id: fach, status: "ANSTEHEND" });
const stunde = (id: string, von: number, bis: number, art: Ereignis["art"] = "stunde"): Ereignis => ({ id, von, bis, titel: id, ort: "", fachId: "boden", art });

test("Kalenderwoche und Datumszeile", () => {
  assert.equal(kalenderwoche("2026-12-04"), 49);
  assert.equal(kalenderwoche("2026-01-01"), 1);
  assert.equal(kalenderwoche("2027-01-01"), 53);
  assert.equal(kalenderwoche("2024-12-30"), 1);
  assert.equal(datumZeile(FR), "Freitag, 4. Dezember, KW 49");
});

const zeile = (id: string, faellig: string, extra: Record<string, unknown> = {}) => ({
  ...frist(id, faellig), wiederhol_regel: null, todo_id: null, pruefung_id: null, parent_deadline_id: null, erstellt_am: "2026-12-01T10:00:00Z", erledigt_am: null, ...extra,
});
const todoZeile = (id: string, extra: Record<string, unknown> = {}) => ({
  id, titel: `Aufgabe ${id}`, fach_id: "boden", prioritaet: "MITTEL" as const, erledigt: false, erstellt_am: "2026-12-01T10:00:00Z",
  parent_id: null, faellig_am: null, erledigt_am: null, ...extra,
});
const aufgaben = (deadlines: ReturnType<typeof zeile>[], todos: ReturnType<typeof todoZeile>[] = [], pruefungen: ReturnType<typeof pruef>[] = []) =>
  aufgabenAusZeilen({ deadlines, todos, pruefungen, noten: [] });

test("Jetzt dran: die dringendste Aufgabe, mit Teilen", () => {
  const deadlines = [
    zeile("p2", "2026-12-04T13:00:00Z"),
    zeile("t1", "2026-12-03T10:00:00Z", { parent_deadline_id: "p2", erledigt: true }),
    zeile("t2", "2026-12-04T10:00:00Z", { parent_deadline_id: "p2" }),
    zeile("spaeter", "2026-12-10T10:00:00Z"),
  ];
  const pruefungen = [pruef("k", "2026-12-16T09:00:00Z", "boden")];
  const j = jetztDran({ aufgaben: aufgaben(deadlines, [], pruefungen), pruefungen, karten: [{ fachId: "boden", anzahl: 36 }] }, FR);
  assert.equal(j?.art, "aufgabe");
  assert.equal(j?.id, "p2");
  assert.deepEqual(j?.art === "aufgabe" && j.teile, { erledigt: 1, gesamt: 2 });
  assert.equal(jetztMeta(j!, FR), "1 von 2 Teilen, Abgabe 14:00, noch 1 Stunde 40");
});

test("Jetzt dran: Art egal, eine wichtige Aufgabe morgen schlägt eine Frist übermorgen (Max 11.12.)", () => {
  const deadlines = [zeile("frist", "2026-12-06T11:17:00Z", { typ: "SONSTIGE" })];
  const todos = [todoZeile("vortrag", { faellig_am: "2026-12-05T18:00:00Z", prioritaet: "HOCH" })];
  const j = jetztDran({ aufgaben: aufgaben(deadlines, todos), pruefungen: [], karten: [] }, FR);
  assert.equal(j?.art === "aufgabe" && j.quelle, "todo");
  assert.equal(j?.id, "vortrag");
  assert.equal(jetztMeta(j!, FR), "fällig morgen");
});

test("Jetzt dran: Termine zählen nicht, ohne offene Aufgabe die Prüfung mit fälligen Karten", () => {
  const pruefungen = [pruef("ohne", "2026-12-08T09:00:00Z", "stat"), pruef("k", "2026-12-16T09:00:00Z", "boden")];
  const alle = aufgaben([zeile("termin", "2026-12-04T13:00:00Z", { typ: "TERMIN" })], [], pruefungen).map((a) => (a.quelle === "pruefung" ? { ...a, erledigt: true } : a));
  const j = jetztDran({ aufgaben: alle, pruefungen, karten: [{ fachId: "boden", anzahl: 36 }] }, FR);
  assert.equal(j?.art, "karten");
  assert.equal(j?.id, "k");
  assert.equal(j?.art === "karten" && j.minuten, 14);
  assert.equal(jetztMeta(j!, FR), "36 Karten fällig, Prüfung in 12 Tagen");
});

test("Jetzt dran: Unteraufgaben zählen nicht, ohne alles null; Meta-Zeilen", () => {
  assert.equal(jetztDran({ aufgaben: aufgaben([zeile("teil", "2026-12-04T10:00:00Z", { parent_deadline_id: "eltern" }), zeile("eltern", "2026-12-20T10:00:00Z", { erledigt: true })]), pruefungen: [], karten: [] }, FR), null);
  assert.equal(jetztDran({ aufgaben: aufgaben([zeile("alt", "2026-12-01T10:00:00Z"), zeile("bald", "2026-12-08T10:00:00Z")]), pruefungen: [], karten: [] }, FR)?.id, "bald", "Überfälliges verdrängt nichts");
  assert.equal(jetztMeta(jetztDran({ aufgaben: aufgaben([zeile("gestern", "2026-12-03T10:00:00Z")]), pruefungen: [], karten: [] }, FR)!, FR), "überfällig", "bis 2 Tage danach noch dran");
  assert.equal(jetztMeta(jetztDran({ aufgaben: aufgaben([zeile("f", "2026-12-04T13:00:00Z", { typ: "SONSTIGE" })]), pruefungen: [], karten: [] }, FR)!, FR), "fällig 14:00, noch 1 Stunde 40");
  assert.equal(jetztMeta(jetztDran({ aufgaben: aufgaben([zeile("w", "2026-12-10T10:00:00Z")]), pruefungen: [], karten: [] }, FR)!, FR), "Abgabe in 6 Tagen");
  assert.equal(jetztMeta(jetztDran({ aufgaben: aufgaben([], [todoZeile("ohne")]), pruefungen: [], karten: [] }, FR)!, FR), "", "ohne Datum keine Zeitangabe");
});

test("Satz aus den Daten", () => {
  assert.equal(hubSatz({ deadlines: [frist("a", "2026-12-04T13:00:00Z")], pruefungen: [], heute: [] }, FR), "Noch eine Abgabe heute, dann ist Wochenende.");
  assert.equal(hubSatz({ deadlines: [frist("a", "2026-12-03T13:00:00Z"), frist("b", "2026-12-03T15:00:00Z")], pruefungen: [], heute: [] }, new Date("2026-12-03T11:20:00Z")), "Noch zwei Abgaben heute.");
  assert.equal(hubSatz({ deadlines: [frist("a", "2026-12-01T13:00:00Z"), frist("b", "2026-12-02T13:00:00Z")], pruefungen: [], heute: [] }, FR), "Zwei Abgaben sind überfällig.");
  assert.equal(hubSatz({ deadlines: [frist("a", "2026-12-04T13:00:00Z", { typ: "FRIST" })], pruefungen: [], heute: [] }, FR), "Noch eine Frist heute, dann ist Wochenende.");
  assert.equal(hubSatz({ deadlines: [frist("a", "2026-12-01T13:00:00Z", { typ: "FRIST" }), frist("b", "2026-12-02T13:00:00Z")], pruefungen: [], heute: [] }, FR), "Zwei Fristen sind überfällig.");
  assert.equal(hubSatz({ deadlines: [], pruefungen: [], heute: [stunde("Tutorium", 15, 16.5)] }, FR), "Heute noch ein Termin, keine Frist.");
  assert.equal(hubSatz({ deadlines: [], pruefungen: [pruef("Statistik", "2026-12-08T09:00:00Z", "stat")], heute: [] }, FR), "Klausur Statistik ist in 4 Tagen.");
  assert.equal(hubSatz({ deadlines: [], pruefungen: [], heute: [] }, SA), "Heute gibt es keinen Termin und keine Frist.");
  assert.equal(hubSatz({ deadlines: [], pruefungen: [], heute: [stunde("VL", 9, 11)] }, FR), "Für heute ist alles erledigt.");
  for (const s of ["Noch eine Abgabe heute, dann ist Wochenende."]) assert.doesNotMatch(s, /[–—]/);
});

test("Texte für Zeit und Abstand", () => {
  assert.equal(dauerLang(100), "1 Stunde 40");
  assert.equal(dauerLang(250, true), "4 Stunden 10 Minuten");
  assert.equal(dauerLang(45), "45 Minuten");
  assert.equal(dauerLang(120), "2 Stunden");
  assert.equal(abstandText("2026-12-05T10:00:00Z", FR), "morgen");
  assert.equal(abstandText("2027-01-22T10:00:00Z", FR), "in 7 Wochen");
  assert.equal(abstandText("2027-02-04T10:00:00Z", FR), "in 2 Monaten");
  assert.equal(kartenMinuten(0), 1);
  assert.equal(minutenWort(1), "1 Minute");
  assert.equal(minutenWort(14), "14 Minuten");
  assert.equal(uhrText(17.5), "17:30");
  assert.equal(uhrText(20), "20");
});

test("Prüfungen: je Fach die nächste, Felder aus dem Anteil, der sitzt", () => {
  const sitzt = sitztJeFach([
    ...Array.from({ length: 6 }, () => ({ fachId: "boden", intervall_tage: 9 })),
    ...Array.from({ length: 4 }, () => ({ fachId: "boden", intervall_tage: 2 })),
    { fachId: null, intervall_tage: 30 },
  ]);
  assert.deepEqual(sitzt.get("boden"), { sitzt: 6, gesamt: 10 });
  const l = pruefungsLeiste(
    {
      pruefungen: [pruef("k1", "2026-12-16T09:00:00Z", "boden"), pruef("k1b", "2027-01-10T09:00:00Z", "boden"), pruef("k3", "2027-02-04T09:00:00Z", "stat"), pruef("vorbei", "2026-12-01T09:00:00Z", "geo")],
      sitzt,
      karten: [{ fachId: "boden", anzahl: 36 }],
      fachName: (id) => (id === "boden" ? "Bodenkunde" : null),
    },
    FR,
  );
  assert.equal(l.bis, "Februar");
  assert.equal(l.spalten.length, 2);
  assert.deepEqual(
    { ...l.spalten[0], lage: Math.round(l.spalten[0].lage * 100) },
    { id: "k1", fachId: "boden", titel: "Bodenkunde", wann: "Mi 16. Dez, in 12 Tagen", lage: 19, felder: 6, sitzt: "60 % der Karten sitzen", faellig: 36, anteil: 0.6, dosis: null },
  );
  assert.equal(l.spalten[1].sitzt, "Noch keine Karten");
  assert.equal(l.spalten[1].lage, 1);
  assert.deepEqual(pruefungsLeiste({ pruefungen: [], sitzt, karten: [], fachName: () => null }, FR), { spalten: [], bis: null });
});

test("Tagesplan: Blöcke im Rahmen, vorbei, längste Lücke mit Vorschlag", () => {
  const plan = tagesplan([stunde("VL Geo", 10.25, 11.75), stunde("Protokoll", 14, 14, "frist"), stunde("Tutorium", 16, 17.5)], FR, { fach: "Bodenkunde", minuten: 14 });
  assert.deepEqual(plan.map((b) => b.art), ["stunde", "frist", "stunde", "luecke"]);
  const luecke = plan.find((b) => b.art === "luecke");
  assert.equal(luecke?.titel, "Frei von 17:30 bis 20 Uhr");
  assert.equal(luecke?.unter, "Lernrunde Bodenkunde einplanen, etwa 14 Minuten");
  assert.equal(plan.find((b) => b.id === "VL Geo")?.vorbei, true);
  assert.equal(plan.find((b) => b.art === "frist")?.titel, "Protokoll");
  // Lücke nach einer Frist um 9 Uhr beginnt um 10, nicht 9:55
  assert.equal(tagesplan([stunde("Frist", 9, 9, "frist")], null, null).find((b) => b.art === "luecke")?.titel, "Frei von 10 bis 20 Uhr");
  // Vergangener Tag: alles vorbei, keine Lücke
  const gestern = tagesplan([stunde("VL", 9, 11)], null, { fach: "Bodenkunde", minuten: 14 }, true);
  assert.deepEqual(gestern.map((b) => [b.art, b.vorbei]), [["stunde", true]]);
  // Überschneidung: nebeneinander in zwei Spalten
  const zwei = tagesplan([stunde("A", 9, 11), stunde("B", 10, 12), stunde("C", 13, 14)], null, null);
  assert.deepEqual(zwei.filter((b) => b.art !== "luecke").map((b) => [b.id, b.spur, b.spuren]), [["A", 0, 2], ["B", 1, 2], ["C", 0, 1]]);
  // Leerer Tag ohne „jetzt“ (anderer Tag): ganzer Tag frei
  assert.equal(tagesplan([], null, null)[0].titel, "Frei von 8 bis 20 Uhr");
  // Keine Lücke von einer Stunde: keine Lücke
  assert.equal(tagesplan([stunde("lang", 8, 20)], null, null).some((b) => b.art === "luecke"), false);
  assert.equal(jetztStunde(FR), 12 + 20 / 60);
  assert.equal(jetztStunde(new Date("2026-12-04T21:00:00Z")), null);
});

test("Wochenrückblick als Satz", () => {
  const s = (tag: string, min: number) => ({ start: `${tag}T10:00:00Z`, dauer_minuten: min });
  assert.equal(wochenRueckblick([s("2026-12-01", 200), s("2026-12-03", 50), s("2026-11-25", 210)], FR), "Diese Woche 4 Stunden 10 Minuten gelernt, 40 Minuten mehr als letzte.");
  assert.equal(wochenRueckblick([], FR), "Diese Woche noch nichts gelernt.");
  assert.equal(wochenRueckblick([s("2026-11-25", 30)], FR), "Diese Woche noch nichts gelernt, 30 Minuten weniger als letzte.");
});

test("Dazu offen: Fach von Jetzt dran, sonst zuletzt offen", () => {
  const d = [{ id: "1", fach_id: "geo" }, { id: "2", fach_id: "boden" }, { id: "3", fach_id: null }];
  assert.deepEqual(dazuOffen(d, "boden"), { titel: "Dazu offen", dateien: [{ id: "2", fach_id: "boden" }] });
  assert.equal(dazuOffen(d, "stat").titel, "Zuletzt offen");
  assert.equal(dazuOffen(d, null).dateien.length, 3);
});

test("Fachkürzel aus dem Namen", () => {
  assert.equal(fachKuerzel("Klinische Psychologie"), "KP");
  assert.equal(fachKuerzel("Methodenlehre"), "ME");
  assert.equal(fachKuerzel("Statistik I"), "ST");
  assert.equal(fachKuerzel(null), "?");
});

test("Dein Tag beginnt eine Stunde vor jetzt", () => {
  assert.deepEqual(planFenster(FR), { von: 11, bis: 20 });
  assert.deepEqual(planFenster(null), { von: 8, bis: 20 });
  assert.deepEqual(planFenster(new Date("2026-12-04T20:30:00Z")), { von: 20, bis: 24 });
  assert.equal(tagesplan([stunde("VL", 9, 10)], FR, null, false, planFenster(FR)).filter((b) => b.art !== "luecke").length, 0);
});

test("Dein Tag schneidet einen laufenden Termin nicht ab", () => {
  // FR liegt um 12 Uhr: Fenster ab 11; die Vorlesung 9:30 bis 11:30 reicht hinein, also ab 9
  assert.deepEqual(planFenster(FR, [stunde("VL", 9.5, 11.5)]), { von: 9, bis: 20 });
  assert.deepEqual(planFenster(FR, [stunde("VL", 9, 10)]), { von: 11, bis: 20 }, "vorbei vor dem Fenster: bleibt draußen");
});

test("Restzeit in Std. und Min., Sekunden erst in der letzten Stunde", () => {
  assert.deepEqual(restZeit("2026-12-04T13:29:30Z", FR), { text: "2 Std. 9 Min.", tickt: false });
  assert.deepEqual(restZeit("2026-12-04T13:20:00Z", FR), { text: "2 Std.", tickt: false });
  assert.deepEqual(restZeit("2026-12-04T12:08:12Z", FR), { text: "48:12", tickt: true });
  assert.equal(restZeit("2026-12-04T11:00:00Z", FR), null);
});

test("Unterzeile nennt den nächsten Termin", () => {
  const heute = [stunde("VL Geo", 10.25, 11.75), stunde("Protokoll", 14, 14, "frist"), { ...stunde("Tutorium Statistik", 16.25, 17.75), ort: "online" }];
  assert.equal(naechsterTermin(heute, FR), "Als Nächstes: Tutorium Statistik um 16:15, online.");
  assert.equal(naechsterTermin([stunde("VL", 8, 10)], FR), "Heute kein Termin mehr.");
  assert.equal(naechsterTermin([], FR), "");
});

test("Mensa als Zeile in der ersten freien halben Stunde mittags", () => {
  const mensa = { mensa: "Mensa Nord", heute: true, gerichte: [{ name: "Linseneintopf", preis: 2.9 }] };
  const elf = new Date("2026-12-04T10:00:00Z");
  const plan = tagesplan([stunde("VL", 10.25, 11.75), stunde("Protokoll", 13, 13, "frist")], elf, null, false, planFenster(elf));
  assert.deepEqual(mensaZeile(plan, mensa, elf), { von: 11.75, text: "Mittag: Mensa Nord, Linseneintopf 2,90" });
  assert.equal(mensaZeile(plan, { ...mensa, heute: false }, elf), null);
  assert.equal(mensaZeile(plan, mensa, new Date("2026-12-04T13:00:00Z")), null);
});

test("Nächste 14 Tage ab morgen mit Überschrift", () => {
  const v = vierzehnTage(
    { deadlines: [frist("heute", "2026-12-04T13:00:00Z"), frist("di", "2026-12-08T11:00:00Z"), frist("spaet", "2026-12-30T11:00:00Z")], pruefungen: [pruef("k", "2026-12-16T09:15:00Z", "boden")] },
    FR,
    14,
  );
  assert.equal(v.tage.length, 14);
  assert.equal(vierzehnTage({ deadlines: [], pruefungen: [] }, FR).tage.length, 10);
  assert.equal(v.tage[0].kurz, "Sa 5.");
  assert.equal(v.tage[0].wochenende, true);
  assert.equal(v.tage[3].eintraege[0].zeit, "12:00");
  assert.equal(v.tage[11].eintraege[0].pruefung, true);
  assert.equal(v.satz, "ab morgen: eine Frist und eine Klausur");
  assert.equal(vierzehnTage({ deadlines: [], pruefungen: [] }, FR).satz, "ab morgen nichts mit Frist");
});

test("Lernstand mit Dosis für heute", () => {
  const sitzt = new Map([["boden", { sitzt: 31, gesamt: 50 }]]);
  const { spalten } = pruefungsLeiste({ pruefungen: [pruef("k", "2026-12-16T09:00:00Z", "boden"), pruef("s", "2027-02-04T09:00:00Z", "stat")], sitzt, karten: [{ fachId: "boden", anzahl: 24 }], fachName: () => null }, FR);
  const d = mitDosis(spalten, sitzt);
  assert.equal(d[0].dosis, "62 % sitzen. Heute 24 Karten, etwa 10 Min.");
  assert.equal(d[1].dosis, null);
});

test("Einzelausfall bleibt sichtbar und gibt nur seine eigene Lernzeit frei", () => {
  const vorlesung = stunde("Mathe", 10, 12);
  const ausfall: Ereignis = { ...vorlesung, status: { ort: "PRAESENZ", besonderheit: "AUSFALL", abweichend: true } };
  const plan = (termine: Ereignis[]) => tagesplan(termine, null, null, false, { von: 9, bis: 13 });
  const luecke = (termine: Ereignis[]) => plan(termine).filter((b) => b.art === "luecke").map((b) => [b.von, b.bis]);
  assert.ok(plan([ausfall]).some((b) => b.id === ausfall.id && b.ausgefallen));
  assert.deepEqual(luecke([ausfall]), [[9, 13]]);
  assert.deepEqual(luecke([ausfall, stunde("Seminar", 11, 12)]), [[9, 11]]);
  assert.equal(plan([ausfall, stunde("Seminar", 11, 12)]).find((b) => b.id === "Seminar")?.spuren, 1);
  assert.deepEqual(luecke([vorlesung]), [[9, 10]]);
});
