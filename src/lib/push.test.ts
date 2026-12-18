import { test } from "node:test";
import assert from "node:assert/strict";
import { aboLesen, geraetName, vapidSchluessel, vorlesungNachricht } from "./push.ts";

test("vapidSchluessel wandelt Base64-URL in Bytes", () => {
  assert.deepEqual([...vapidSchluessel("AQID_-8")], [1, 2, 3, 255, 239]);
  assert.deepEqual([...vapidSchluessel("AQID")], [1, 2, 3], "ohne Auffüllen");
  assert.deepEqual([...vapidSchluessel("AQI=")], [1, 2], "mit Auffüllen");
  assert.throws(() => vapidSchluessel(""), /Ungültiger/);
  assert.throws(() => vapidSchluessel("ab+c"), /Ungültiger/, "normales Base64 ist kein Base64-URL");
});

test("ein echter VAPID-Schlüssel hat 65 Bytes", () => {
  const schluessel = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
  const bytes = vapidSchluessel(schluessel);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 4, "unkomprimierter Punkt beginnt mit 0x04");
});

test("aboLesen nimmt nur vollständige Abos", () => {
  const gut = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BEl62iUYgUivxIkv", auth: "k8JV6sjdbhAi" } };
  assert.deepEqual(aboLesen(gut), { endpoint: gut.endpoint, p256dh: gut.keys.p256dh, auth: gut.keys.auth });
  assert.equal(aboLesen(null), null);
  assert.equal(aboLesen({ ...gut, endpoint: "http://unsicher.example/x" }), null);
  assert.equal(aboLesen({ ...gut, keys: { p256dh: gut.keys.p256dh } }), null);
  assert.equal(aboLesen({ ...gut, keys: { ...gut.keys, auth: "kurz" } }), null);
  assert.equal(aboLesen({ ...gut, keys: { ...gut.keys, p256dh: "mit Leerzeichen drin" } }), null);
  assert.equal(aboLesen({ ...gut, endpoint: `https://x.example/${"a".repeat(1000)}` }), null);
});

test("geraetName erkennt gängige Kombinationen", () => {
  assert.equal(geraetName("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"), "Chrome auf Windows");
  assert.equal(geraetName("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0"), "Edge auf Windows");
  assert.equal(geraetName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1"), "Safari auf iOS");
  assert.equal(geraetName("Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0"), "Firefox auf Linux");
  assert.equal(geraetName("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "Chrome auf Android");
  assert.equal(geraetName(""), "Browser");
});

test("vorlesungNachricht: Raum, Online und ohne Ort", () => {
  const basis = { eintragId: "e1", datum: "2026-12-18", fach: "Mathe 1", minuten: 5 };
  const n = vorlesungNachricht({ ...basis, raum: "A 101", online: false });
  assert.equal(n.titel, "Mathe 1 in 5 Min · A 101", "der Raum steht so da, wie er im Stundenplan eingetragen ist");
  assert.equal(n.url, "/vorlesung/e1?datum=2026-12-18");
  assert.equal(n.tag, "vorlesung-e1-2026-12-18");
  assert.equal(vorlesungNachricht({ ...basis, raum: "A 101", online: true }).titel, "Mathe 1 in 5 Min · Online");
  assert.equal(vorlesungNachricht({ ...basis, raum: "  ", online: false }).titel, "Mathe 1 in 5 Min");
  assert.equal(vorlesungNachricht({ ...basis, minuten: 4.6, raum: null, online: false }).titel, "Mathe 1 in 5 Min", "gerundet");
  assert.equal(vorlesungNachricht({ ...basis, minuten: 0, raum: null, online: false }).titel, "Mathe 1 in 1 Min", "nie 0 Minuten");
});
