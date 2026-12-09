// KI-00b: Audio-Einstieg für den App-Code (Diktieren, Transkription, Vorlesen).
// server-only: API-Keys und Modell-IDs bleiben auf dem Server.
// Spracherkennung läuft immer über Mistral (Voxtral). Das Vorlesen über Mistral oder
// ElevenLabs, je nach KI_TTS_ANBIETER (leer = mistral).
import "server-only";
import { sprechenMit, transkribierenMit, type AudioKonfig, type Transkript, type TtsFormat } from "@/lib/ki/audio-kern";
import { ELEVENLABS_STANDARD_MODELL, sprechenElevenLabs, type ElevenLabsKonfig } from "@/lib/ki/elevenlabs-kern";
import { STANDARD_STIMME, stimmeFuer, type VorleseStimme } from "@/lib/ki/stimme";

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

/** voice_id je Stimme aus der Umgebung (nur ElevenLabs) */
function elevenLabsStimmen(): Record<VorleseStimme, string | undefined> {
  return { WEIBLICH: umgebung("ELEVENLABS_STIMME_WEIBLICH"), MAENNLICH: umgebung("ELEVENLABS_STIMME_MAENNLICH") };
}

export function elevenLabsKonfig(stimme?: string): ElevenLabsKonfig {
  return {
    basisUrl: umgebung("ELEVENLABS_BASIS_URL") ?? "https://api.elevenlabs.io/v1",
    apiKey: umgebung("ELEVENLABS_API_KEY"),
    modell: umgebung("ELEVENLABS_MODELL") ?? ELEVENLABS_STANDARD_MODELL,
    stimme,
    sprache: "de",
  };
}

/**
 * Sind Spracherkennung bzw. Sprachausgabe eingerichtet? (für Button-Zustände)
 * `stimmenwahl`: Nutzer können in den Einstellungen zwischen weiblich und männlich wählen.
 */
export function audioVerfuegbar(): { diktat: boolean; vorlesen: boolean; stimmenwahl: boolean } {
  const k = audioKonfig();
  if (ttsAnbieter() === "elevenlabs") {
    const ids = elevenLabsStimmen();
    const key = Boolean(umgebung("ELEVENLABS_API_KEY"));
    return {
      diktat: Boolean(k.apiKey && k.sttModell),
      vorlesen: key && Boolean(ids.WEIBLICH || ids.MAENNLICH),
      stimmenwahl: key && Boolean(ids.WEIBLICH && ids.MAENNLICH),
    };
  }
  return { diktat: Boolean(k.apiKey && k.sttModell), vorlesen: Boolean(k.apiKey && k.ttsModell), stimmenwahl: false };
}

export function transkribieren(datei: Blob, sprache: "de" | "en", optionen: { dateiname?: string; zeitstempel?: boolean; geschaetzteSekunden?: number | null } = {}): Promise<Transkript> {
  return transkribierenMit(audioKonfig(), { datei, sprache, dateiname: optionen.dateiname ?? "aufnahme.webm", zeitstempel: optionen.zeitstempel, geschaetzteSekunden: optionen.geschaetzteSekunden });
}

/**
 * Vorlesen. ElevenLabs: `stimme` ist die Wahl aus den Einstellungen (Standard männlich),
 * `sprecher: 2` (Lern-Podcast) spricht mit der anderen Stimme.
 * Mistral: eine Stimme (KI_AUDIO_STIMME), `sprecher: 2` nutzt KI_AUDIO_STIMME_2; `stimme` zählt dort nicht.
 */
export function sprechen(
  text: string,
  optionen: { format?: TtsFormat; signal?: AbortSignal; sprecher?: 1 | 2; stimme?: VorleseStimme } = {},
) {
  const format = optionen.format ?? "mp3";
  if (ttsAnbieter() === "elevenlabs") {
    const id = stimmeFuer(optionen.stimme ?? STANDARD_STIMME, optionen.sprecher ?? 1, elevenLabsStimmen());
    return sprechenElevenLabs(elevenLabsKonfig(id), { text, format, signal: optionen.signal });
  }
  const konfig = audioKonfig();
  const stimme = optionen.sprecher === 2 ? (umgebung("KI_AUDIO_STIMME_2") ?? konfig.stimme) : konfig.stimme;
  return sprechenMit({ ...konfig, stimme }, { text, format, stream: true, signal: optionen.signal });
}
