import { test } from "node:test";
import assert from "node:assert/strict";
import { LOESCH_START, loeschenAbgleichen, loeschenBeginnt, loeschenFertig, ohneAusgeblendete } from "./loeschen.ts";

test("eine Löschung: sofort ausgeblendet, danach einmal auffrischen", () => {
  const s1 = loeschenBeginnt(LOESCH_START, "a");
  assert.deepEqual([...s1.ausgeblendet], ["a"]);
  assert.equal(s1.offen, 1);
  const { stand, auffrischen } = loeschenFertig(s1, "a", true);
  assert.equal(auffrischen, true);
  assert.equal(stand.offen, 0);
  assert.equal(stand.erfolgreich, 0, "nach dem Auffrischen beginnt die Zählung von vorn");
  assert.deepEqual([...stand.ausgeblendet], ["a"], "bleibt ausgeblendet, bis der Server die Liste ohne ihn liefert");
});

test("mehrere Löschungen: erst nach der letzten auffrischen", () => {
  let s = LOESCH_START;
  for (const id of ["a", "b", "c", "d", "e"]) s = loeschenBeginnt(s, id);
  assert.equal(s.offen, 5);
  const ergebnisse: boolean[] = [];
  for (const id of ["c", "a", "e", "b"]) {
    const r = loeschenFertig(s, id, true);
    s = r.stand;
    ergebnisse.push(r.auffrischen);
  }
  assert.deepEqual(ergebnisse, [false, false, false, false]);
  const letzte = loeschenFertig(s, "d", true);
  assert.equal(letzte.auffrischen, true);
  assert.equal(letzte.stand.ausgeblendet.size, 5);
});

test("Fehler mittendrin: Eintrag erscheint wieder, die anderen bleiben weg", () => {
  let s = ["a", "b", "c"].reduce(loeschenBeginnt, LOESCH_START);
  let r = loeschenFertig(s, "b", false);
  s = r.stand;
  assert.equal(r.auffrischen, false);
  assert.deepEqual([...s.ausgeblendet].sort(), ["a", "c"]);
  r = loeschenFertig(s, "a", true);
  s = r.stand;
  assert.equal(r.auffrischen, false);
  r = loeschenFertig(s, "c", true);
  assert.equal(r.auffrischen, true);
});

test("nur Fehler: nicht auffrischen", () => {
  const s = ["a", "b"].reduce(loeschenBeginnt, LOESCH_START);
  const r1 = loeschenFertig(s, "a", false);
  const r2 = loeschenFertig(r1.stand, "b", false);
  assert.equal(r1.auffrischen, false);
  assert.equal(r2.auffrischen, false);
  assert.equal(r2.stand.ausgeblendet.size, 0);
});

test("neue Löschung nach dem Auffrischen zählt neu", () => {
  let r = loeschenFertig(loeschenBeginnt(LOESCH_START, "a"), "a", true);
  assert.equal(r.auffrischen, true);
  r = loeschenFertig(loeschenBeginnt(r.stand, "b"), "b", false);
  assert.equal(r.auffrischen, false, "die frühere Löschung ist schon aufgefrischt");
});

test("ohneAusgeblendete filtert nach Schlüssel", () => {
  const liste = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(ohneAusgeblendete(liste, new Set(["b"]), (e) => e.id), [{ id: "a" }, { id: "c" }]);
  assert.equal(ohneAusgeblendete(liste, new Set(), (e) => e.id), liste, "ohne Ausgeblendete dieselbe Liste");
});

test("Abgleich: bestätigte Löschung endet, wiederhergestellter Eintrag erscheint wieder", () => {
  let s = loeschenBeginnt(LOESCH_START, "a");
  s = loeschenFertig(s, "a", true).stand;
  assert.equal(loeschenAbgleichen(s, ["a", "b"]), s, "Server liefert ihn noch: bleibt ausgeblendet, derselbe Stand");
  const bestaetigt = loeschenAbgleichen(s, ["b"]);
  assert.deepEqual([...bestaetigt.ausgeblendet], []);
  assert.deepEqual([...bestaetigt.geloescht], []);
  assert.deepEqual(ohneAusgeblendete([{ id: "a" }, { id: "b" }], bestaetigt.ausgeblendet, (e) => e.id), [{ id: "a" }, { id: "b" }], "wiederhergestellt: wieder sichtbar");
});

test("Abgleich lässt laufende und fehlgeschlagene Löschungen in Ruhe", () => {
  let s = loeschenBeginnt(LOESCH_START, "a");
  assert.equal(loeschenAbgleichen(s, []), s, "läuft noch: bleibt ausgeblendet");
  s = loeschenFertig(s, "a", false).stand;
  assert.deepEqual([...s.geloescht], []);
});
