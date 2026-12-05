// services/api — rozpoznawanie mowy (STT) przez Google Cloud Speech-to-Text (REST). Klient wysyła wypowiedź
// wydzieloną przez wykrywanie aktywności głosu (VAD); backend rozpoznaje tekst. Interfejs pozwala na upgrade do
// strumieniowego gRPC bez zmiany wywołań orkiestratora.
import { config } from "../config.js";

export interface RecognitionResult {
  text: string;
  confidence: number;
}

/**
 * Rozpoznaje wypowiedź z audio (base64, kodowanie LINEAR16/OPUS). Pusty tekst, gdy klucz nieobecny albo brak mowy.
 * @param audioBase64 zawartość audio zakodowana base64
 * @param kodowanie kodowanie zgodne z Google (np. "LINEAR16", "WEBM_OPUS", "OGG_OPUS")
 * @param probkowanie częstotliwość próbkowania audio
 */
export async function recognize(
  audioBase64: string,
  encoding: string,
  sampleRate: number,
  signal: AbortSignal,
): Promise<RecognitionResult> {
  const key = config.google.key();
  if (!key || !audioBase64) return { text: "", confidence: 0 };

  const url = new URL("https://speech.googleapis.com/v1/speech:recognize");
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
