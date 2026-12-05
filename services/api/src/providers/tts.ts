// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/providers/tts.ts
// Responsibility:   Splits answer text into speech units and synthesizes each through Google text-to-speech, returning base64 audio.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

  const url = new URL(config.google.tts.url);
  url.searchParams.set("key", key);
  const body = {
    input: { text: text },
    voice: { languageCode: config.google.tts.language, name: voice },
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
