import { test } from "node:test";
import assert from "node:assert/strict";
import { SPUR_VOLL, spurAnteil, spurText, timerAnteil } from "./spur.ts";

test("Spur: nichts an = leer, wenig = sichtbar, viel = voll", () => {
  assert.equal(spurAnteil(0, SPUR_VOLL.karten), 0);
  assert.equal(spurAnteil(-3, 5), 0);
  assert.equal(spurAnteil(Number.NaN, 5), 0);
  assert.equal(spurAnteil(1, SPUR_VOLL.karten), 0.2);
  assert.equal(spurAnteil(36, SPUR_VOLL.karten), 0.72);
  assert.equal(spurAnteil(80, SPUR_VOLL.karten), 1);
  assert.equal(spurAnteil(3, 0), 0);
});

test("Spur: Text für Screenreader in Einzahl und Mehrzahl", () => {
  assert.equal(spurText("karten", 0), "");
  assert.equal(spurText("karten", 1), "1 Karte fällig");
  assert.equal(spurText("karten", 36), "36 Karten fällig");
  assert.equal(spurText("fristen", 2), "2 Fristen in den nächsten 7 Tagen");
  assert.equal(spurText("chat", 1), "1 ungelesene Nachricht");
});

test("Spur: Timer zeigt die gelaufene Zeit, nicht gestartet = leer", () => {
  assert.equal(timerAnteil(null), 0);
  assert.equal(timerAnteil({ laeuft: false, restMs: 1500, dauerMs: 1500 }), 0);
  assert.equal(timerAnteil({ laeuft: true, restMs: 750, dauerMs: 1500 }), 0.5);
  assert.equal(timerAnteil({ laeuft: true, restMs: 1499, dauerMs: 1500 }), 0.05);
  assert.equal(timerAnteil({ laeuft: false, restMs: 0, dauerMs: 1500 }), 1);
});
