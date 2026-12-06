import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FACH_TOENE, fachFarbe, fachTon, naechsteFarbe } from "./fach-farben.ts";

/**
 * Kontrastprüfung je Fläche (DESIGN.md Abschnitt 2): rechnet die Token aus globals.css nach WCAG 2.
 * Text 1 und 2, Fachfarben und Zeit brauchen 4,5:1 auf Rahmen, Fläche, Karte, Hover und Ebene,
 * Text 3 auf allem außer der Ebene (dort gilt Text 2), Eingabefeld-Rand und Fokus 3:1.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(kopf: string): Record<string, string> {
  const start = css.indexOf(kopf);
  assert.ok(start >= 0, `Block fehlt: ${kopf}`);
  const ende = css.indexOf("}", start);
  const werte: Record<string, string> = {};
  for (const m of css.slice(start, ende).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) werte[m[1]] = m[2].trim();
  return werte;
}

type RGB = [number, number, number];

function oklch(l: number, c: number, h: number): RGB {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return lin.map((x) => Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))) as RGB;
}

/** Farbe als sRGB 0..1 mit Deckkraft; var() wird im selben Block aufgelöst, --p3 ist 1 (sRGB-Bildschirm) */
function farbe(wert: string, t: Record<string, string>): { rgb: RGB; alpha: number } {
  const v = /^var\(--([a-z0-9-]+)\)$/.exec(wert);
  if (v) return farbe(t[v[1]], t);
  const hex = /^#([0-9a-f]{6})$/i.exec(wert);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { rgb: [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255) as RGB, alpha: 1 };
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(wert);
  if (rgb) return { rgb: [rgb[1], rgb[2], rgb[3]].map((x) => Number(x) / 255) as RGB, alpha: Number(rgb[4]) };
  const ok = /^oklch\(([\d.]+) calc\(([\d.]+) \* var\(--p3\)\) ([\d.]+)\)$/.exec(wert);
  if (ok) return { rgb: oklch(Number(ok[1]), Number(ok[2]), Number(ok[3])), alpha: 1 };
  throw new Error(`Farbe nicht lesbar: ${wert}`);
}

const mischen = (oben: { rgb: RGB; alpha: number }, unten: RGB): RGB =>
  oben.rgb.map((x, i) => x * oben.alpha + unten[i] * (1 - oben.alpha)) as RGB;

const helligkeit = (c: RGB) => {
  const [r, g, b] = c.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const kontrast = (a: RGB, b: RGB) => {
  const [x, y] = [helligkeit(a), helligkeit(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const DESIGNS: [string, Record<string, string>][] = [
  ["Sternenhimmel warm", block('\n[data-theme="nacht"] {')],
  ["Hochschule", block('[data-theme="hochschule"] {')],
];
const neutral = block('[data-theme="nacht"][data-scheme="neutral"] {');
DESIGNS.push(["Sternenhimmel neutral", { ...DESIGNS[0][1], ...neutral }]);

const FLAECHEN = ["rahmen", "flaeche", "karte", "flaeche-hover", "ebene"];
const FAECHER = FACH_TOENE.map((t) => `fach-${t.name}`);

for (const [name, t] of DESIGNS) {
  const grund = (f: string) => farbe(t[f], t).rgb;
  const pruefe = (vorne: string, flaechen: string[], mindest: number) => {
    for (const f of flaechen) {
      const k = kontrast(mischen(farbe(t[vorne], t), grund(f)), grund(f));
      assert.ok(k >= mindest, `${name}: --${vorne} auf --${f} nur ${k.toFixed(2)}:1`);
    }
  };

  test(`${name}: Text 1 und 2 lesbar auf jeder Fläche`, () => {
    pruefe("text", FLAECHEN, 4.5);
    pruefe("text-2", FLAECHEN, 4.5);
  });

  test(`${name}: Text 3 lesbar außer auf der Ebene`, () => {
    pruefe("text-3", ["rahmen", "flaeche", "karte"], 4.5);
  });

  test(`${name}: Fächer und Zeit lesbar auf Fläche, Karte, Ebene und als Chip`, () => {
    pruefe("zeit-text", ["flaeche", "karte", "ebene"], 4.5);
    for (const fach of FAECHER) {
      pruefe(fach, ["flaeche", "karte", "ebene"], 4.5);
      // Kürzel-Chip: Fachfarbe auf 12 % Tönung der eigenen Farbe über der Fläche
      const ton = mischen({ rgb: farbe(t[fach], t).rgb, alpha: 0.12 }, grund("flaeche"));
      const k = kontrast(farbe(t[fach], t).rgb, ton);
      assert.ok(k >= 4.5, `${name}: --${fach} als Chip nur ${k.toFixed(2)}:1`);
    }
  });

  test(`${name}: Hauptknopf, Eingabefeld und Fokus`, () => {
    const k = kontrast(grund("auf-handeln"), grund("handeln"));
    assert.ok(k >= 4.5, `${name}: Schrift im Hauptknopf nur ${k.toFixed(2)}:1`);
    pruefe("rand-eingabe", ["flaeche", "karte"], 3);
    pruefe("fokus", FLAECHEN, 3);
  });
}

test("System dunkel gleicht Sternenhimmel", () => {
  const nacht = block('\n[data-theme="nacht"] {');
  const system = block('@media (prefers-color-scheme: dark) {\n  [data-theme="system"] {');
  assert.deepEqual(system, nacht);
});

test("Fachfarben: Standardvergabe und Zuordnung alter Farben", () => {
  assert.equal(naechsteFarbe([]), "#76CF8A");
  assert.equal(naechsteFarbe([{ farbe: "#76cf8a" }]), "#E57693");
  assert.equal(fachTon("#E57693"), "himbeere");
  assert.equal(fachFarbe("#76CF8A"), "var(--fach-farn)");
  // alte Palette vor Aufgabe 17
  assert.equal(fachTon("#4C9A6B"), "farn");
  assert.equal(fachTon("#3E6FB0"), "kobalt");
  assert.equal(fachTon("#C0568A"), "magenta");
  assert.equal(fachTon("#8A8A8A"), "stein");
  assert.equal(fachTon(null), null);
  assert.equal(fachTon("rot"), null);
});
