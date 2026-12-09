import { test } from "node:test";
import assert from "node:assert/strict";
import { sprechenElevenLabs, type ElevenLabsKonfig } from "./elevenlabs-kern.ts";
import { KiAusgelastet, KiEingabe, KiKonfiguration } from "./fehler.ts";

const KONFIG: ElevenLabsKonfig = {
  basisUrl: "https://api.example.test/v1/",
  apiKey: "geheim",
  modell: "modell-test",
  stimme: "stimme/de",
  sprache: "de",
};

function mock(antworten: (() => Response | Promise<Response>)[]) {
  const aufrufe: { url: string; init: RequestInit }[] = [];
  const pausen: number[] = [];
  let i = 0;
  return {
    aufrufe,
    pausen,
    u: {
      fetch: (async (url: string, init: RequestInit) => {
        aufrufe.push({ url, init });
        return antworten[Math.min(i++, antworten.length - 1)]();
      }) as typeof fetch,
      warten: async (ms: number) => {
        pausen.push(ms);
      },
      log: () => {},
    },
  };
}

async function bytes(strom: ReadableStream<Uint8Array>): Promise<number[]> {
  const liste: number[] = [];
  const leser = strom.getReader();
  while (true) {
    const { value, done } = await leser.read();
    if (done) return liste;
    liste.push(...value);
  }
}

const audio = (zahlen: number[]) => () => new Response(new Uint8Array(zahlen), { status: 200, headers: { "content-type": "audio/mpeg" } });

test("ElevenLabs: URL mit Stimme und Format, Header xi-api-key, Body mit Text, Modell und Sprache", async () => {
  const { u, aufrufe } = mock([audio([9, 8, 7])]);
  const r = await sprechenElevenLabs(KONFIG, { text: "  Hallo  " }, u);
  assert.deepEqual(await bytes(r.audio), [9, 8, 7]);
  assert.equal(r.mime, "audio/mpeg");
  assert.equal(r.zeichen, 5);
  assert.equal(aufrufe[0].url, "https://api.example.test/v1/text-to-speech/stimme%2Fde/stream?output_format=mp3_44100_128");
  const header = aufrufe[0].init.headers as Record<string, string>;
  assert.equal(header["xi-api-key"], "geheim");
  assert.equal(header.authorization, undefined);
  assert.deepEqual(JSON.parse(String(aufrufe[0].init.body)), { text: "Hallo", model_id: "modell-test", language_code: "de" });
});

test("ElevenLabs: PCM wird unterstützt, nicht unterstützte Formate werden abgelehnt", async () => {
  const { u, aufrufe } = mock([audio([1])]);
  await sprechenElevenLabs(KONFIG, { text: "x", format: "pcm" }, u);
  assert.match(aufrufe[0].url, /output_format=pcm_24000$/);
  await assert.rejects(sprechenElevenLabs(KONFIG, { text: "x", format: "flac" }, u), KiEingabe);
  assert.equal(aufrufe.length, 1);
});

test("ElevenLabs: ein Wiederholungsversuch bei 503, danach ausgelastet", async () => {
  const a = mock([() => new Response("", { status: 503 }), audio([5])]);
  assert.deepEqual(await bytes((await sprechenElevenLabs(KONFIG, { text: "x" }, a.u)).audio), [5]);
  assert.equal(a.aufrufe.length, 2);
  const b = mock([() => new Response("", { status: 429 })]);
  await assert.rejects(sprechenElevenLabs(KONFIG, { text: "x" }, b.u), KiAusgelastet);
});

test("ElevenLabs: fehlender Key oder fehlende Stimme, leerer oder zu langer Text", async () => {
  const { u, aufrufe } = mock([audio([1])]);
  await assert.rejects(sprechenElevenLabs({ ...KONFIG, apiKey: undefined }, { text: "x" }, u), KiKonfiguration);
  await assert.rejects(sprechenElevenLabs({ ...KONFIG, stimme: " " }, { text: "x" }, u), KiKonfiguration);
  await assert.rejects(sprechenElevenLabs(KONFIG, { text: "   " }, u), KiEingabe);
  await assert.rejects(sprechenElevenLabs(KONFIG, { text: "a".repeat(4001) }, u), KiEingabe);
  assert.equal(aufrufe.length, 0);
});
