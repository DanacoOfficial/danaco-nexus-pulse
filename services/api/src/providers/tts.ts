// services/api — synteza mowy (TTS) przez Google Cloud Text-to-Speech, głosy Chirp 3 HD (męski i żeński, z konfiguracji).
// Dla niskiej latencji odpowiedź modelu jest dzielona na zdania i syntezowana przyrostowo (pseudo-strumień);
// każdy fragment wraca jako audio base64 gotowe do odtworzenia w kliencie.
import { config } from "../config.js";

export interface FragmentMowy {
  audioBase64: string;
  probkowanie: number;
  tekst: string;
}

const ROZDZIELACZ_ZDAN = /(?<=[.!?…])\s+|\n+/;

/** Dzieli tekst na krótkie jednostki mowy (zdania), żeby zacząć mówić, zanim model skończy odpowiedź. */
export function naJednostkiMowy(tekst: string): string[] {
  return tekst
    .split(ROZDZIELACZ_ZDAN)
    .map((z) => z.trim())
    .filter((z) => z.length > 0);
}

/** Syntezuje pojedynczą jednostkę mowy. Pusty wynik, gdy klucz nieobecny (usługa działa, głos wyłączony miękko). */
export async function syntezuj(
  tekst: string,
  sygnal: AbortSignal,
  glos: string = config.google.tts.glos,
): Promise<FragmentMowy | null> {
  const klucz = config.google.key();
  if (!klucz || !tekst.trim()) return null;

  const url = new URL("https://texttospeech.googleapis.com/v1/text:synthesize");
  url.searchParams.set("key", klucz);
  const cialo = {
    input: { text: tekst },
    voice: { languageCode: config.google.stt.jezyk, name: glos },
    audioConfig: {
      audioEncoding: "OGG_OPUS",
      sampleRateHertz: config.google.tts.probkowanie,
      speakingRate: 1.0,
    },
  };
  const odp = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cialo),
    signal: sygnal,
  });
  if (!odp.ok) throw new Error(`TTS: HTTP ${odp.status}`);
  const dane = (await odp.json()) as { audioContent?: string };
  if (!dane.audioContent) return null;
  return { audioBase64: dane.audioContent, probkowanie: config.google.tts.probkowanie, tekst };
}
