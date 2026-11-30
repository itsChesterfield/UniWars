import { test } from "node:test";
import assert from "node:assert/strict";
import { STUDIO_SYSTEM } from "./studio.ts";
import { PERSOENLICHKEITEN } from "./lernraum.ts";

// Hausregel: keine Gedankenstriche und keine Emojis in Texten. Modelle ahmen den Stil ihres Prompts nach,
// darum darf der Prompt selbst keine enthalten und nirgends Emojis erlauben.
const GEDANKENSTRICH = / [–—] /;
const EMOJI = /\p{Extended_Pictographic}/u;
const EMOJI_ERLAUBT = /emojis? sparsam|höchstens (ein|eins)[^.]*emoji/i;

test("Studio-Prompt: keine Gedankenstriche, keine Emojis, Regel dagegen steht drin", () => {
  assert.doesNotMatch(STUDIO_SYSTEM, GEDANKENSTRICH);
  assert.doesNotMatch(STUDIO_SYSTEM, EMOJI);
  assert.match(STUDIO_SYSTEM, /ohne Emojis und ohne Gedankenstriche/);
});

test("Persönlichkeiten: keine Gedankenstriche, keine Erlaubnis für Emojis", () => {
  for (const [name, p] of Object.entries(PERSOENLICHKEITEN)) {
    assert.doesNotMatch(p.anweisung, GEDANKENSTRICH, name);
    assert.doesNotMatch(p.anweisung, EMOJI_ERLAUBT, name);
  }
});
