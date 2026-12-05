// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/providers/stt.ts
// Responsibility:   Sends recorded audio to Google speech recognition and returns the transcript with confidence.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — rozpoznawanie mowy (STT) przez Google Cloud Speech-to-Text (REST). Klient wysyła wypowiedź
// wydzieloną przez wykrywanie aktywności głosu (VAD); backend rozpoznaje tekst. Interfejs pozwala na upgrade do
// strumieniowego gRPC bez zmiany wywołań orkiestratora.
import { config } from "../config.js";

export interface RecognitionResult {
  text: string;
  confidence: number;
}

/**
 * Rozpoznaje wypowiedź z audio (base64, kodowanie LINEAR16/OPUS). Zwraca pusty tekst, gdy klucz jest nieobecny albo brak mowy.
 * @param audioBase64 zawartość audio zakodowana base64
 * @param encoding kodowanie zgodne z Google (na przykład "LINEAR16", "WEBM_OPUS", "OGG_OPUS")
 * @param sampleRate częstotliwość próbkowania audio
 */
export async function recognize(
  audioBase64: string,
  encoding: string,
  sampleRate: number,
  signal: AbortSignal,
): Promise<RecognitionResult> {
  const key = config.google.key();
  if (!key || !audioBase64) return { text: "", confidence: 0 };

  const url = new URL(config.google.stt.url);
  url.searchParams.set("key", key);
  const body = {
    config: {
      encoding: encoding,
      sampleRateHertz: sampleRate,
      languageCode: config.google.stt.language,
      model: config.google.stt.model,
      enableAutomaticPunctuation: true,
    },
    audio: { content: audioBase64 },
  };
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: signal,
  });
  if (!response.ok) throw new Error(`STT: HTTP ${response.status} ${(await response.text()).slice(0, 300)}`);
  const data = (await response.json()) as {
    results?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }>;
  };
  const bestAlternative = data.results?.[0]?.alternatives?.[0];
  return { text: (bestAlternative?.transcript ?? "").trim(), confidence: bestAlternative?.confidence ?? 0 };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
