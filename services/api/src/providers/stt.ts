// services/api — rozpoznawanie mowy (STT) przez Google Cloud Speech-to-Text (REST). Klient wysyła wypowiedź
// wydzieloną przez wykrywanie aktywności głosu (VAD); backend rozpoznaje tekst. Interfejs pozwala na upgrade do
// strumieniowego gRPC bez zmiany wywołań orkiestratora.
import { config } from "../config.js";

export interface WynikRozpoznania {
  tekst: string;
  pewnosc: number;
}

/**
 * Rozpoznaje wypowiedź z audio (base64, kodowanie LINEAR16/OPUS). Pusty tekst, gdy klucz nieobecny albo brak mowy.
 * @param audioBase64 zawartość audio zakodowana base64
 * @param kodowanie kodowanie zgodne z Google (np. "LINEAR16", "WEBM_OPUS", "OGG_OPUS")
 * @param probkowanie częstotliwość próbkowania audio
 */
export async function rozpoznaj(
  audioBase64: string,
  kodowanie: string,
  probkowanie: number,
  sygnal: AbortSignal,
): Promise<WynikRozpoznania> {
  const klucz = config.google.key();
  if (!klucz || !audioBase64) return { tekst: "", pewnosc: 0 };

  const url = new URL("https://speech.googleapis.com/v1/speech:recognize");
  url.searchParams.set("key", klucz);
  const cialo = {
    config: {
      encoding: kodowanie,
      sampleRateHertz: probkowanie,
      languageCode: config.google.stt.jezyk,
      model: config.google.stt.model,
      enableAutomaticPunctuation: true,
    },
    audio: { content: audioBase64 },
  };
  const odp = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cialo),
    signal: sygnal,
  });
  if (!odp.ok) throw new Error(`STT: HTTP ${odp.status} ${(await odp.text()).slice(0, 300)}`);
  const dane = (await odp.json()) as {
    results?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }>;
  };
  const najlepsza = dane.results?.[0]?.alternatives?.[0];
  return { tekst: (najlepsza?.transcript ?? "").trim(), pewnosc: najlepsza?.confidence ?? 0 };
}
