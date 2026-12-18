import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLAN_STANDARD_MIN,
  blockPruefen,
  bloeckeAlsEreignisse,
  freieLuecken,
  istPlanbar,
  planbareTage,
  standardDauer,
  stundeAus,
  zeitAus,
  type PlanBlock,
} from "./tagesplan-bloecke.ts";
import { tagesplan, TAGESPLAN } from "./hub-tisch.ts";
import type { Ereignis } from "./hub-buehne.ts";

const block = (teil: Partial<PlanBlock>): PlanBlock => ({
  id: "b1",
  datum: "2026-12-21",
  von: "10:00:00",
  bis: "11:30:00",
  titel: "Übungsblatt",
  fach_id: "f1",
  erledigt: false,
  aufgabe_typ: null,
  aufgabe_id: null,
  ...teil,
});
const vorlesung: Ereignis = { id: "v1", von: 10, bis: 12, titel: "Mathe", ort: "A 101", fachId: "f1", art: "stunde" };

test("Zeiten hin und zurück", () => {
  assert.equal(stundeAus("10:30:00"), 10.5);
  assert.equal(stundeAus("07:45"), 7.75);
  assert.equal(zeitAus(10.5), "10:30");
  assert.equal(zeitAus(24), "23:59", "nie über Mitternacht");
});

test("bloeckeAlsEreignisse: nur der Tag, als Art plan, sortiert", () => {
  const e = bloeckeAlsEreignisse([block({ id: "b2", von: "14:00", bis: "15:00" }), block({}), block({ id: "b3", datum: "2026-12-22" })], "2026-12-21");
  assert.deepEqual(e.map((x) => x.id), ["b1", "b2"]);
  assert.equal(e[0].art, "plan");
  assert.equal(e[0].von, 10);
  assert.equal(e[0].bis, 11.5);
  assert.equal(e[0].erledigt, false);
});

test("Überschneidung mit einer Vorlesung: beide nebeneinander im Tagesplan", () => {
  const plan = tagesplan([vorlesung, ...bloeckeAlsEreignisse([block({})], "2026-12-21")], null, null, false, TAGESPLAN);
  const v = plan.find((b) => b.id === "v1");
  const p = plan.find((b) => b.id === "b1");
  assert.ok(v && p);
  assert.equal(v.spuren, 2);
  assert.equal(p.spuren, 2);
  assert.notEqual(v.spur, p.spur);
  assert.equal(p.art, "plan");
});

test("Block über die Fenstergrenze wird im Tagesplan abgeschnitten", () => {
  const plan = tagesplan(bloeckeAlsEreignisse([block({ von: "19:00", bis: "21:30" })], "2026-12-21"), null, null, false, TAGESPLAN);
  const p = plan.find((b) => b.id === "b1");
  assert.equal(p?.bis, 20);
  const vorher = tagesplan(bloeckeAlsEreignisse([block({ von: "06:00", bis: "07:00" })], "2026-12-21"), null, null, false, TAGESPLAN);
  assert.equal(vorher.find((b) => b.id === "b1"), undefined, "ganz außerhalb fällt er weg");
});

test("erledigter Block belegt keine Lücke mehr", () => {
  const offen = tagesplan(bloeckeAlsEreignisse([block({ von: "08:00", bis: "19:30" })], "2026-12-21"), null, null, false, TAGESPLAN);
  assert.equal(offen.some((b) => b.art === "luecke"), false);
  const erledigt = tagesplan(bloeckeAlsEreignisse([block({ von: "08:00", bis: "19:30", erledigt: true })], "2026-12-21"), null, null, false, TAGESPLAN);
  assert.equal(erledigt.find((b) => b.id === "b1")?.erledigt, true);
  assert.equal(erledigt.some((b) => b.art === "luecke"), true);
});

test("standardDauer: Zeitschätzung, sonst eine Stunde", () => {
  assert.equal(standardDauer({ zeitschaetzungMin: 90 }), 90);
  assert.equal(standardDauer({ zeitschaetzungMin: 50 }), 45, "aufs Viertelstunden-Raster");
  assert.equal(standardDauer({ zeitschaetzungMin: 5 }), 15, "mindestens 15 Minuten");
  assert.equal(standardDauer({ zeitschaetzungMin: null }), PLAN_STANDARD_MIN);
  assert.equal(standardDauer({ zeitschaetzungMin: 0 }), PLAN_STANDARD_MIN);
  assert.equal(standardDauer(null), PLAN_STANDARD_MIN);
});

test("freieLuecken: zwischen Terminen, Ausfall und erledigt zählen nicht", () => {
  const e = [vorlesung, ...bloeckeAlsEreignisse([block({ von: "14:00", bis: "15:00" })], "2026-12-21")];
  assert.deepEqual(freieLuecken(e, TAGESPLAN), [
    { von: 8, bis: 10 },
    { von: 12, bis: 14 },
    { von: 15, bis: 20 },
  ]);
  const ausfall: Ereignis = { ...vorlesung, status: { ort: "PRAESENZ", besonderheit: "AUSFALL" } as Ereignis["status"] };
  assert.deepEqual(freieLuecken([ausfall], TAGESPLAN), [{ von: 8, bis: 20 }]);
  assert.deepEqual(freieLuecken(bloeckeAlsEreignisse([block({ erledigt: true })], "2026-12-21"), TAGESPLAN), [{ von: 8, bis: 20 }]);
  assert.deepEqual(freieLuecken(e, TAGESPLAN, 13), [{ von: 13, bis: 14 }, { von: 15, bis: 20 }], "ab jetzt");
  assert.deepEqual(freieLuecken([{ ...vorlesung, von: 8.1, bis: 20 }], TAGESPLAN), [], "6 Minuten sind keine Lücke");
});

test("planbareTage: heute bis 14 Tage voraus, Tag 15 nicht", () => {
  const jetzt = new Date("2026-12-18T10:00:00Z");
  const tage = planbareTage(jetzt);
  assert.equal(tage.length, 15);
  assert.equal(tage[0], "2026-12-18");
  assert.equal(tage[14], "2027-01-01");
  assert.equal(istPlanbar("2027-01-01", jetzt), true);
  assert.equal(istPlanbar("2027-01-02", jetzt), false, "Tag 15 ist nicht planbar");
  assert.equal(istPlanbar("2026-12-17", jetzt), false, "nicht rückwärts");
});

test("planbareTage über die Zeitumstellung (Europe/Berlin)", () => {
  // 25.10.2026, 23:30 Berlin (UTC+1 nach der Umstellung) ist in UTC noch derselbe Tag; kurz nach Mitternacht Berlin schon der nächste
  assert.equal(planbareTage(new Date("2026-10-25T22:30:00Z"))[0], "2026-10-25");
  assert.equal(planbareTage(new Date("2026-10-25T23:30:00Z"))[0], "2026-10-26");
  // 28.03.2026, 23:30 Berlin (UTC+1), am Morgen danach Sommerzeit
  const tage = planbareTage(new Date("2026-03-28T22:30:00Z"));
  assert.deepEqual(tage.slice(0, 3), ["2026-03-28", "2026-03-29", "2026-03-30"]);
  // Wanduhrzeit bleibt: ein Block 10 bis 11 Uhr am Umstellungstag ist eine Stunde lang
  const e = bloeckeAlsEreignisse([block({ datum: "2026-03-29", von: "10:00", bis: "11:00" })], "2026-03-29");
  assert.equal(e[0].bis - e[0].von, 1);
});

test("blockPruefen: Raster, Tag, Titel", () => {
  const jetzt = new Date("2026-12-18T10:00:00Z");
  assert.deepEqual(blockPruefen({ datum: "2026-12-21", von: "10:07", dauerMin: 50, titel: "  Lernen " }, jetzt), {
    ok: true,
    datum: "2026-12-21",
    von: "10:00",
    bis: "10:45",
    titel: "Lernen",
  });
  assert.equal(blockPruefen({ datum: "2026-12-21", von: "23:30", dauerMin: 120, titel: "Spät" }, jetzt).ok, true, "endet um 23:59");
  assert.equal(blockPruefen({ datum: "2027-01-02", von: "10:00", dauerMin: 60, titel: "X" }, jetzt).ok, false);
  assert.equal(blockPruefen({ datum: "2026-12-21", von: "10:00", dauerMin: 5, titel: "X" }, jetzt).ok, false);
  assert.equal(blockPruefen({ datum: "2026-12-21", von: "10:00", dauerMin: 60, titel: " " }, jetzt).ok, false);
  assert.equal(blockPruefen({ datum: "2026-12-21", von: "abc", dauerMin: 60, titel: "X" }, jetzt).ok, false);
});

test("blockPruefen: vergangener Block behält beim Ändern seinen Tag, verschieben in die Vergangenheit geht nicht", () => {
  const jetzt = new Date("2026-12-18T10:00:00Z");
  const e = { datum: "2026-12-17", von: "10:00", dauerMin: 60, titel: "Lernen" };
  assert.equal(blockPruefen(e, jetzt).ok, false, "neu anlegen für gestern geht nicht");
  assert.equal(blockPruefen(e, jetzt, "2026-12-17").ok, true, "gestriger Block bleibt bearbeitbar");
  assert.equal(blockPruefen({ ...e, datum: "2026-12-16" }, jetzt, "2026-12-17").ok, false, "nicht auf einen anderen vergangenen Tag");
});
