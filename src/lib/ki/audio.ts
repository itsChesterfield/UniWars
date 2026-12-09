// KI-00b: Audio-Einstieg für den App-Code (Diktieren, Transkription, Vorlesen).
// server-only: API-Keys und Modell-IDs bleiben auf dem Server.
// Spracherkennung läuft immer über Mistral (Voxtral). Das Vorlesen über Mistral oder
// ElevenLabs, je nach KI_TTS_ANBIETER (leer = mistral).
import "server-only";
import { sprechenMit, transkribierenMit, type AudioKonfig, type Transkript, type TtsFormat } from "@/lib/ki/audio-kern";
import { ELEVENLABS_STANDARD_MODELL, sprechenElevenLabs, type ElevenLabsKonfig } from "@/lib/ki/elevenlabs-kern";

const umgebung = (name: string) => process.env[name]?.trim() || undefined;

export type TtsAnbieter = "mistral" | "elevenlabs";

export function ttsAnbieter(): TtsAnbieter {
  return umgebung("KI_TTS_ANBIETER")?.toLowerCase() === "elevenlabs" ? "elevenlabs" : "mistral";
}

export function audioKonfig(): AudioKonfig {
  return {
    basisUrl: umgebung("KI_BASIS_URL") ?? "https://api.mistral.ai/v1",
    apiKey: umgebung("MISTRAL_API_KEY"),
    sttModell: umgebung("KI_AUDIO_STT_MODELL"),
    ttsModell: umgebung("KI_AUDIO_TTS_MODELL"),
    stimme: umgebung("KI_AUDIO_STIMME"),
  };
}

export function elevenLabsKonfig(): ElevenLabsKonfig {
  return {
    basisUrl: umgebung("ELEVENLABS_BASIS_URL") ?? "https://api.elevenlabs.io/v1",
    apiKey: umgebung("ELEVENLABS_API_KEY"),
    modell: umgebung("ELEVENLABS_MODELL") ?? ELEVENLABS_STANDARD_MODELL,
    stimme: umgebung("ELEVENLABS_STIMME"),
    sprache: "de",
  };
}

/** Sind Spracherkennung bzw. Sprachausgabe eingerichtet? (für Button-Zustände) */
export function audioVerfuegbar(): { diktat: boolean; vorlesen: boolean } {
  const k = audioKonfig();
  const vorlesen =
    ttsAnbieter() === "elevenlabs"
      ? Boolean(elevenLabsKonfig().apiKey && elevenLabsKonfig().stimme)
      : Boolean(k.apiKey && k.ttsModell);
  return { diktat: Boolean(k.apiKey && k.sttModell), vorlesen };
}

export function transkribieren(datei: Blob, sprache: "de" | "en", optionen: { dateiname?: string; zeitstempel?: boolean; geschaetzteSekunden?: number | null } = {}): Promise<Transkript> {
  return transkribierenMit(audioKonfig(), { datei, sprache, dateiname: optionen.dateiname ?? "aufnahme.webm", zeitstempel: optionen.zeitstempel, geschaetzteSekunden: optionen.geschaetzteSekunden });
}

/**
 * Vorlesen; `sprecher: 2` nutzt die zweite Stimme (KI_AUDIO_STIMME_2 bzw. ELEVENLABS_STIMME_2),
 * für den Lern-Podcast. Leer = dieselbe Stimme wie Sprecher 1.
 */
export function sprechen(text: string, optionen: { format?: TtsFormat; signal?: AbortSignal; sprecher?: 1 | 2 } = {}) {
  const format = optionen.format ?? "mp3";
  if (ttsAnbieter() === "elevenlabs") {
    const konfig = elevenLabsKonfig();
    const stimme = optionen.sprecher === 2 ? (umgebung("ELEVENLABS_STIMME_2") ?? konfig.stimme) : konfig.stimme;
    return sprechenElevenLabs({ ...konfig, stimme }, { text, format, signal: optionen.signal });
  }
  const konfig = audioKonfig();
  const stimme = optionen.sprecher === 2 ? (umgebung("KI_AUDIO_STIMME_2") ?? konfig.stimme) : konfig.stimme;
  return sprechenMit({ ...konfig, stimme }, { text, format, stream: true, signal: optionen.signal });
}
