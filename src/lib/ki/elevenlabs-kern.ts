/**
 * Vorlesen über ElevenLabs: reine Logik ohne Next.js, testbar mit gemocktem fetch.
 * Im App-Code NICHT direkt importieren, sondern über `audio.ts` (server-only).
 *
 * Stand der ElevenLabs-Doku (Dez. 2026):
 *  - POST {basis}/text-to-speech/{voice_id}/stream?output_format=mp3_44100_128
 *  - Header `xi-api-key`, JSON-Body { text, model_id, language_code }
 *  - Antwort: rohes Audio als Strom
 * Modell und Stimme kommen ausschließlich aus der Umgebung.
 */
import { abbruchSteuerung, STANDARD_UMGEBUNG, statusFehler, type KiUmgebung } from "./anfrage.ts";
import { KiAbgebrochen, KiEingabe, KiKonfiguration, KiNichtVerfuegbar, KiZeitueberschreitung } from "./fehler.ts";
import { MAX_TTS_ZEICHEN, TTS_MIME, type TtsFormat } from "./audio-kern.ts";

export type ElevenLabsKonfig = {
  basisUrl: string;
  apiKey: string | undefined;
  modell: string;
  stimme: string | undefined;
  sprache: string;
};

export const ELEVENLABS_STANDARD_MODELL = "eleven_multilingual_v2";

/** Unsere Formate → `output_format` von ElevenLabs. Nur, was die App tatsächlich nutzt. */
const AUSGABE: Partial<Record<TtsFormat, string>> = {
  mp3: "mp3_44100_128",
  pcm: "pcm_24000",
};

/** Text → Sprache über ElevenLabs. Gleiche Rückgabe wie `sprechenMit` aus audio-kern. */
export async function sprechenElevenLabs(
  konfig: ElevenLabsKonfig,
  eingabe: { text: string; format?: TtsFormat; signal?: AbortSignal },
  umgebung: Partial<KiUmgebung> = {},
): Promise<{ audio: ReadableStream<Uint8Array>; mime: string; zeichen: number }> {
  const u = { ...STANDARD_UMGEBUNG, ...umgebung };
  if (!konfig.apiKey?.trim()) throw new KiKonfiguration("Umgebungsvariable ELEVENLABS_API_KEY fehlt");
  if (!konfig.stimme?.trim()) throw new KiKonfiguration("Umgebungsvariable ELEVENLABS_STIMME_WEIBLICH oder ELEVENLABS_STIMME_MAENNLICH fehlt");
  const text = eingabe.text.trim();
  if (!text) throw new KiEingabe("Es gibt nichts vorzulesen.");
  if (text.length > MAX_TTS_ZEICHEN) throw new KiEingabe("Der Text ist zu lang zum Vorlesen.");
  const format = eingabe.format ?? "mp3";
  const ausgabe = AUSGABE[format];
  if (!ausgabe) throw new KiEingabe(`Das Format ${format} ist für das Vorlesen nicht verfügbar.`);

  const basis = konfig.basisUrl.replace(/\/+$/, "");
  const url = `${basis}/text-to-speech/${encodeURIComponent(konfig.stimme)}/stream?output_format=${ausgabe}`;

  const versuch = async () => {
    const start = Date.now();
    const abbruch = abbruchSteuerung(u.timeoutMs, eingabe.signal);
    let status = 0;
    try {
      const antwort = await u.fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": konfig.apiKey as string },
        body: JSON.stringify({ text, model_id: konfig.modell, language_code: konfig.sprache }),
        signal: abbruch.signal,
      });
      status = antwort.status;
      const problem = statusFehler(status);
      if (problem) return { ok: false as const, ...problem };
      if (!antwort.body) return { ok: false as const, fehler: new KiNichtVerfuegbar("Antwort ohne Inhalt"), wiederholbar: false };
      // Timeout gilt bis zur Antwort; danach läuft der Strom ohne Zeitlimit weiter
      abbruch.aufraeumen();
      return { ok: true as const, audio: antwort.body };
    } catch (err) {
      if (abbruch.timeout()) return { ok: false as const, fehler: new KiZeitueberschreitung(), wiederholbar: false };
      if (eingabe.signal?.aborted) return { ok: false as const, fehler: new KiAbgebrochen("vom Nutzer abgebrochen"), wiederholbar: false };
      return { ok: false as const, fehler: new KiNichtVerfuegbar(err instanceof Error ? err.message : "Netzwerkfehler"), wiederholbar: true };
    } finally {
      abbruch.aufraeumen();
      u.log({ modell: konfig.modell, art: "sprechen", anbieter: "elevenlabs", zeichen: text.length, status: status || "netzwerk", dauer_ms: Date.now() - start });
    }
  };

  let r = await versuch();
  if (!r.ok && r.wiederholbar && !eingabe.signal?.aborted) {
    await u.warten(u.wiederholenNachMs);
    r = await versuch();
  }
  if (!r.ok) throw r.fehler;
  return { audio: r.audio, mime: TTS_MIME[format], zeichen: text.length };
}
