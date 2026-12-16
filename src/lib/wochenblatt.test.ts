import { test } from "node:test";
import assert from "node:assert/strict";
import { montagVor, stundenText, wocheVon, wochenSatz, wochenSpanne } from "./wochenblatt.ts";

const s = (iso: string, min: number, fach: string | null = "f1") => ({ start: iso, dauer_minuten: min, fach_id: fach });

test("wocheVon: Summe, Runden, Lerntage, Fächer", () => {
  const montag = new Date(2026, 10, 30);
  const w = wocheVon([s(new Date(2026, 10, 30, 9).toISOString(), 25), s(new Date(2026, 11, 1, 9).toISOString(), 50, "f2"), s(new Date(2026, 11, 1, 15).toISOString(), 25, null), s(new Date(2026, 10, 20).toISOString(), 99)], montag);
  assert.equal(w.minuten, 100);
  assert.equal(w.runden, 3);
  assert.equal(w.lerntage, 2);
  assert.equal(w.faecher, 2);
});

test("montagVor und wochenSpanne", () => {
  const m = montagVor(new Date(2026, 11, 3), 1);
  assert.equal(m.getDate(), 23);
  assert.equal(wochenSpanne(new Date(2026, 10, 23)), "23. bis 29. November");
  assert.equal(wochenSpanne(new Date(2026, 11, 28)), "28. Dezember bis 3. Januar");
});

test("wochenSatz", () => {
  const w = (minuten: number, lerntage = 3) => ({ montag: new Date(), tage: [], minuten, runden: 0, lerntage, faecher: 0 });
  assert.equal(wochenSatz(w(0), null, 0), "In dieser Woche noch keine Lernzeit.");
  assert.equal(wochenSatz(w(600), w(300), 500), "Deine stärkste Woche bisher.");
  assert.equal(wochenSatz(w(400), w(300), 500), "1 h 40 min mehr als in der Woche davor.");
  assert.equal(wochenSatz(w(200), w(300), 500), "1 h 40 min weniger als in der Woche davor.");
  assert.equal(wochenSatz(w(200), null, 0, ), "An 3 Tagen gelernt.");
  assert.equal(stundenText(870), "14 h 30 min");
  assert.equal(stundenText(95), "1 h 35 min");
  assert.equal(stundenText(45), "45 min");
});
