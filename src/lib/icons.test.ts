import { test } from "node:test";
import assert from "node:assert/strict";
import { ICONS, istIconName, symbolTeile } from "./icons.ts";

test("Icons: jedes Symbol lässt sich lesen und bleibt im 24er-Raster", () => {
  for (const [name, kurz] of Object.entries(ICONS)) {
    const teile = symbolTeile(kurz);
    assert.ok(teile.length > 0, name);
    for (const t of teile) {
      if (t.art === "pfad") {
        assert.match(t.d, /^[Mm]/, `${name}: Pfad beginnt mit M`);
        assert.doesNotMatch(t.d, /NaN|undefined/, name);
        for (const zahl of t.d.match(/-?\d*\.?\d+/g) ?? []) assert.ok(Math.abs(Number(zahl)) <= 24, `${name}: ${zahl}`);
      } else {
        const werte = t.art === "rect" ? [t.x, t.y, t.b, t.h, t.r] : t.art === "quad" ? [t.x, t.y, t.x + 3, t.y + 3] : [t.x, t.y, t.r];
        for (const w of werte) assert.ok(Number.isFinite(w) && w >= 0 && w <= 24, `${name}: ${w}`);
      }
    }
  }
});

test("Icons: Namen statt Zeichen, keine Emojis im Satz", () => {
  assert.ok(istIconName("loeschen"));
  assert.ok(!istIconName("🗑"));
  assert.ok(!istIconName("toString"));
  for (const kurz of Object.values(ICONS)) assert.doesNotMatch(kurz, /\p{Extended_Pictographic}/u);
});

test("Icons: jedes Bereichssymbol trägt das Quadrat, Aktionen nicht (Aufgabe 16b)", () => {
  const bereiche = ["hub", "dateiablage", "notizen", "karteikarten", "pdf", "lernraum", "fokus", "mindmap", "whiteboard", "literatur",
    "text", "praesentation", "tabelle", "mikrofon", "chat", "studio", "einstellungen", "termine", "aufgaben", "noten", "fortschritt", "faecher"] as const;
  for (const name of bereiche) assert.ok(symbolTeile(ICONS[name]).some((t) => t.art === "quad"), name);
  for (const name of ["plus", "schliessen", "haken", "pfeil-links"] as const) {
    assert.ok(!symbolTeile(ICONS[name]).some((t) => t.art === "quad"), name);
  }
  assert.deepEqual(symbolTeile("quad:10.5,12"), [{ art: "quad", x: 10.5, y: 12 }]);
});

test("Icons: „Alles“ sind vier Kacheln, Bereichssymbole ohne runde Ecken", () => {
  assert.equal(symbolTeile(ICONS.alles).filter((t) => t.art === "rect").length, 4);
  for (const name of ["hub", "karteikarten", "termine", "whiteboard", "tabelle"] as const) {
    for (const t of symbolTeile(ICONS[name])) if (t.art === "rect") assert.equal(t.r, 0, name);
  }
});
