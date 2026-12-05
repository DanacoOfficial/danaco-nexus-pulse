// services/api — synteza mowy (TTS) przez Google Cloud Text-to-Speech, głosy Chirp 3 HD (męski i żeński, z konfiguracji).
// Dla niskiej latencji odpowiedź modelu jest dzielona na zdania i syntezowana przyrostowo (pseudo-strumień);
// każdy fragment wraca jako audio base64 gotowe do odtworzenia w kliencie.
import { config } from "../config.js";

export interface SpeechFragment {
  audioBase64: string;
  sampleRate: number;
  text: string;
}

const SENTENCE_SEPARATOR = /(?<=[.!?…])\s+|\n+/;

/** Dzieli tekst na krótkie jednostki mowy (zdania), żeby zacząć mówić, zanim model skończy odpowiedź. */
export function toSpeechUnits(text: string): string[] {
  return text
    .split(SENTENCE_SEPARATOR)
    .map((z) => z.trim())
    .filter((z) => z.length > 0);
}

/** Tekst do przeczytania na głos: bez znaczników Markdown, emoji, adresów i wypunktowań (lektor czytałby je dosłownie). */
export function forSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>~|]+/g, "")
    .replace(/^\s*(?:[-•]|\d+[.)])\s+/gm, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Syntezuje pojedynczą jednostkę mowy. Pusty wynik, gdy klucz nieobecny (usługa działa, głos wyłączony miękko). */
export async function synthesize(
  text: string,
  signal: AbortSignal,
  voice: string = config.google.tts.voice,
): Promise<SpeechFragment | null> {
  const key = config.google.key();
  text = forSpeech(text);
  if (!key || !text) return null;

  const url = new URL("https://texttospeech.googleapis.com/v1/text:synthesize");
  url.searchParams.set("key", key);
  const body = {
    input: { text: text },
    voice: { languageCode: config.google.stt.language, name: voice },
    audioConfig: {
      audioEncoding: "OGG_OPUS",
      sampleRateHertz: config.google.tts.sampleRate,
      speakingRate: config.google.tts.tempo,
    },
  };
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: signal,
  });
  if (!response.ok) throw new Error(`TTS: HTTP ${response.status}`);
  const data = (await response.json()) as { audioContent?: string };
  if (!data.audioContent) return null;
  return { audioBase64: data.audioContent, sampleRate: config.google.tts.sampleRate, text };
}
