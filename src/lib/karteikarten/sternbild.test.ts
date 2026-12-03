import { test } from "node:test";
import assert from "node:assert/strict";
import { hash, kuerzesterBaum, MAX_STERNE, stand, sternbild, sternVon, type SternKarte } from "./sternbild.ts";

const jetzt = new Date("2026-12-02T12:00:00Z");
const karte = (i: number, iv = 0, gelernt: string | null = null, faellig = false): SternKarte => ({
  id: `karte-${i}`,
  erstellt_am: `2026-11-01T10:${String(i % 60).padStart(2, "0")}:${String(Math.floor(i / 60)).padStart(2, "0")}Z`,
  intervall_tage: iv,
  zuletzt_gelernt: gelernt,
  naechste_abfrage: faellig ? "2026-12-01T00:00:00Z" : "2026-12-30T00:00:00Z",
});

test("Sternbild: Hash ist fest und liegt zwischen 0 und 1", () => {
  assert.equal(hash("abc"), hash("abc"));
  assert.notEqual(hash("abc"), hash("abd"));
  for (const t of ["", "x", "karte-1", "ä"]) assert.ok(hash(t) >= 0 && hash(t) <= 1);
});

test("Sternbild: ein Stern pro Karte, Baum mit n-1 Kanten", () => {
  const bild = sternbild(Array.from({ length: 12 }, (_, i) => karte(i)), jetzt);
  assert.equal(bild.sterne.length, 12);
  assert.equal(bild.kanten.length, 11);
  const erreicht = new Set([0]);
  for (let n = 0; n < 12; n++)
    for (const [a, b] of bild.kanten)
      if (erreicht.has(a) || erreicht.has(b)) {
        erreicht.add(a);
        erreicht.add(b);
      }
  assert.equal(erreicht.size, 12);
});

test("Sternbild: eine neue Karte lässt die vorhandenen Sterne an ihrem Platz", () => {
  const alt = sternbild(Array.from({ length: 8 }, (_, i) => karte(i)), jetzt);
  const neu = sternbild(Array.from({ length: 9 }, (_, i) => karte(i)), jetzt);
  for (let i = 0; i < 8; i++) assert.deepEqual([neu.sterne[i].x, neu.sterne[i].y], [alt.sterne[i].x, alt.sterne[i].y]);
});

test("Sternbild: Reihenfolge der Eingabe ändert nichts", () => {
  const k = Array.from({ length: 10 }, (_, i) => karte(i));
  const a = sternbild(k, jetzt);
  const b = sternbild([...k].reverse(), jetzt);
  assert.deepEqual(a.sterne.map((s) => [s.x, s.y]), b.sterne.map((s) => [s.x, s.y]));
});

test("Sternbild: ab 30 Karten fasst ein Stern mehrere zusammen, keine Karte geht verloren", () => {
  const k = Array.from({ length: 75 }, (_, i) => karte(i));
  const bild = sternbild(k, jetzt);
  assert.equal(bild.sterne.length, MAX_STERNE);
  assert.equal(bild.sterne.reduce((n, s) => n + s.karten.length, 0), 75);
  assert.ok(sternVon(bild, "karte-70") >= 0);
});

test("Sternbild: Sterne halten Abstand", () => {
  const bild = sternbild(Array.from({ length: 30 }, (_, i) => karte(i)), jetzt);
  for (let i = 0; i < bild.sterne.length; i++)
    for (let j = i + 1; j < bild.sterne.length; j++) {
      const d = Math.hypot(bild.sterne[i].x - bild.sterne[j].x, bild.sterne[i].y - bild.sterne[j].y);
      assert.ok(d > 20, `Sterne ${i} und ${j} zu nah (${d})`);
    }
});

test("Sternbild: Lernstand und fällig je Stern, schwächster Stand zählt", () => {
  const k = [karte(0, 0, null, true), karte(1, 10, "2026-11-20T00:00:00Z"), karte(2, 3, "2026-11-28T00:00:00Z")];
  const bild = sternbild(k, jetzt);
  assert.equal(bild.sterne[0].reife, "neu");
  assert.equal(bild.sterne[0].faellig, true);
  assert.equal(bild.sterne[1].reife, "sicher");
  assert.equal(bild.sterne[2].reife, "jung");
  assert.deepEqual(stand(k, jetzt), { anzahl: 3, faellig: 1, sitzt: 1, neu: 1, hartnaeckig: 0 });
});

test("Sternbild: kürzester Baum kreuzt sich nicht", () => {
  const pts = Array.from({ length: 25 }, (_, i) => ({ x: hash(`x${i}`) * 300, y: hash(`y${i}`) * 120 }));
  const kanten = kuerzesterBaum(pts);
  const schneiden = (a: (typeof pts)[0], b: (typeof pts)[0], c: (typeof pts)[0], d: (typeof pts)[0]) => {
    const o = (p: (typeof pts)[0], q: (typeof pts)[0], r: (typeof pts)[0]) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  for (const [i, j] of kanten)
    for (const [k, l] of kanten) {
      if (new Set([i, j, k, l]).size < 4) continue;
      assert.ok(!schneiden(pts[i], pts[j], pts[k], pts[l]));
    }
});

test("Sternbild: leerer Stapel", () => {
  const bild = sternbild([], jetzt);
  assert.equal(bild.sterne.length, 0);
  assert.equal(bild.kanten.length, 0);
});
