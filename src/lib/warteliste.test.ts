import { test } from "node:test";
import assert from "node:assert/strict";
import { eigenerPfad, hatZugang, wartelisteAktiv, wartelisteEmail, wartelisteQuelle } from "./warteliste.ts";

test("wartelisteAktiv: ausdrücklich an und aus", () => {
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: "true" }), true);
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: " TRUE " }), true);
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: "false", VERCEL_ENV: "production" }), false);
});

test("wartelisteAktiv: fehlt oder Tippfehler sperrt nur in Produktion", () => {
  assert.equal(wartelisteAktiv({}), false);
  assert.equal(wartelisteAktiv({ VERCEL_ENV: "preview" }), false);
  assert.equal(wartelisteAktiv({ VERCEL_ENV: "production" }), true);
  assert.equal(wartelisteAktiv({ RAILWAY_ENVIRONMENT_NAME: "production" }), true);
  assert.equal(wartelisteAktiv({ RAILWAY_ENVIRONMENT_NAME: "uniwars-pr-12" }), false);
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: "false", RAILWAY_ENVIRONMENT_NAME: "production" }), false);
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: "ture", VERCEL_ENV: "production" }), true);
  assert.equal(wartelisteAktiv({ WARTELISTE_AKTIV: "1", VERCEL_ENV: "production" }), true);
});

test("hatZugang: nur der Wert true zählt", () => {
  assert.equal(hatZugang({ zugang: true }), true);
  assert.equal(hatZugang({ zugang: "true" }), false);
  assert.equal(hatZugang({ zugang: false }), false);
  assert.equal(hatZugang({}), false);
  assert.equal(hatZugang(null), false);
});

test("wartelisteEmail: trim, klein, Länge, Format", () => {
  assert.equal(wartelisteEmail("  Max@Uni.DE "), "max@uni.de");
  assert.equal(wartelisteEmail("kein-at.de"), null);
  assert.equal(wartelisteEmail("a@b"), null);
  assert.equal(wartelisteEmail("mit leer@uni.de"), null);
  assert.equal(wartelisteEmail(`${"a".repeat(250)}@b.de`), null);
  assert.equal(wartelisteEmail(null), null);
});

test("wartelisteQuelle: unbekannt wird zur Seite", () => {
  assert.equal(wartelisteQuelle("landing"), "landing");
  assert.equal(wartelisteQuelle("<script>"), "warteliste-seite");
});

test("eigenerPfad: keine Weiterleitung auf fremde Seiten", () => {
  assert.equal(eigenerPfad("/notizen", "/"), "/notizen");
  assert.equal(eigenerPfad("@boese.de", "/"), "/");
  assert.equal(eigenerPfad("//boese.de", "/"), "/");
  assert.equal(eigenerPfad("/\\boese.de", "/"), "/");
  assert.equal(eigenerPfad("https://boese.de", "/"), "/");
  assert.equal(eigenerPfad(null, "/reset-password"), "/reset-password");
});
