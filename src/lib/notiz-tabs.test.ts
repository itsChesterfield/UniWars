import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_TABS, TAB_HALTEZEIT_MS, tabBeruehren, tabsAufraeumen, tabsLesen } from "./notiz-tabs.ts";

const JETZT = 1_800_000_000_000;

test("tabsLesen: alte Liste aus Ids gilt als eben geöffnet", () => {
  assert.deepEqual(tabsLesen('["a","b"]', JETZT), [
    { id: "a", t: JETZT },
    { id: "b", t: JETZT },
  ]);
});

test("tabsLesen: Unsinn, doppelte und zu viele", () => {
  assert.deepEqual(tabsLesen("kaputt", JETZT), []);
  assert.deepEqual(tabsLesen('{"id":"a"}', JETZT), []);
  assert.deepEqual(tabsLesen('[{"id":"a","t":5},{"id":"a","t":9},3]', JETZT), [{ id: "a", t: 5 }]);
  const viele = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, t: i })));
  assert.equal(tabsLesen(viele, JETZT).length, MAX_TABS);
});

test("tabBeruehren: frischt auf, ohne die Reihenfolge zu ändern", () => {
  const tabs = [
    { id: "a", t: 1 },
    { id: "b", t: 2 },
  ];
  assert.deepEqual(tabBeruehren(tabs, "a", JETZT), [
    { id: "a", t: JETZT },
    { id: "b", t: 2 },
  ]);
});

test("tabBeruehren: beim neunten fällt der am längsten unberührte, nicht der erste", () => {
  const tabs = Array.from({ length: MAX_TABS }, (_, i) => ({ id: `n${i}`, t: 100 + i }));
  tabs[3].t = 1;
  const neu = tabBeruehren(tabs, "neu", JETZT);
  assert.equal(neu.length, MAX_TABS);
  assert.ok(!neu.some((tab) => tab.id === "n3"));
  assert.equal(neu[0].id, "n0");
  assert.equal(neu.at(-1)?.id, "neu");
});

test("tabsAufraeumen: sieben Tage halten, offene Notiz bleibt", () => {
  const tabs = [
    { id: "frisch", t: JETZT - 1000 },
    { id: "grenze", t: JETZT - TAB_HALTEZEIT_MS },
    { id: "alt", t: JETZT - TAB_HALTEZEIT_MS - 1 },
    { id: "offen", t: 0 },
  ];
  assert.deepEqual(
    tabsAufraeumen(tabs, JETZT, "offen").map((tab) => tab.id),
    ["frisch", "grenze", "offen"],
  );
});
