import { test } from "node:test";
import assert from "node:assert/strict";
import { entwurfSpeicher, gleicheFassung, type Entwurf } from "./entwurf.ts";

const entwurf: Entwurf = {
  basis: "2026-12-10T12:00:00Z",
  fassung: { titel: "Test", inhalt: { type: "doc", content: [] }, klartext: "", woerter: 0 },
};

test("Der Vergleich berücksichtigt Formatierungen, aber keine jsonb-Schlüsselreihenfolge", () => {
  const { fassung } = entwurf;
  assert.ok(gleicheFassung(fassung, { ...fassung, inhalt: { content: [], type: "doc" } }));
  assert.ok(!gleicheFassung(fassung, { ...fassung, inhalt: { type: "doc", content: [{ type: "paragraph" }] } }));
});

test("Entwürfe sind pro Konto und Dokument getrennt. Eine späte Bestätigung lässt neuere Daten stehen.", () => {
  function speicher() {
    const daten: Record<string, string> = {};
    return Object.defineProperties(daten, {
      getItem: { value: (key: string) => daten[key] ?? null },
      setItem: { value: (key: string, value: string) => { daten[key] = value; } },
      removeItem: { value: (key: string) => { delete daten[key]; } },
    });
  }
  const vorher = Object.getOwnPropertyDescriptors(globalThis);
  try {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: speicher() });
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: speicher() });
    const ersterTab = entwurfSpeicher("A", "1");
    assert.ok(ersterTab.merken(entwurf));
    assert.deepEqual(entwurfSpeicher("A", "1").eigener, entwurf);
    assert.equal(entwurfSpeicher("B", "1").eigener, undefined);
    assert.deepEqual(entwurfSpeicher("B", "1").andere, []);
    assert.equal(entwurfSpeicher("A", "2").eigener, undefined);
    const alterStand = entwurfSpeicher("A", "1");
    const neu = { ...entwurf, fassung: { ...entwurf.fassung, titel: "Neuer" } };
    ersterTab.merken(neu);
    alterStand.entfernen();
    assert.deepEqual(entwurfSpeicher("A", "1").eigener, neu);
    ersterTab.entfernen();
    assert.equal(entwurfSpeicher("A", "1").eigener, undefined);
  } finally {
    for (const key of ["localStorage", "sessionStorage"] as const) {
      if (vorher[key]) Object.defineProperty(globalThis, key, vorher[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
