// services/api — konfiguracja usługi z zmiennych środowiskowych (zero kodu sztywnego). Sekrety z plików *_FILE.
import { readFileSync } from "node:fs";
import { env, liczbaEnv, flaga } from "@nexus-pulse/core";

function sekretOpcjonalny(nazwaFile: string): string {
  const sciezka = process.env[nazwaFile];
  if (!sciezka) return "";
  try {
    return readFileSync(sciezka, "utf8").trim();
  } catch {
    return "";
  }
}

export const config = {
  stage: env("NEXUS_PULSE_STAGE", "staging"),
  http: {
    host: env("NEXUS_PULSE_API_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_PULSE_API_PORT", 9070),
    wsPath: env("NEXUS_PULSE_WS_PATH", "/ws"),
    publicUrl: env("NEXUS_PULSE_PUBLIC_URL", "http://127.0.0.1:9070"),
    // źródła dopuszczone do żądań między hostami (dev, aplikacja na innym porcie); produkcja za Caddy: puste
    corsOrigins: env("NEXUS_PULSE_CORS_ORIGINS", "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  },
  accounts: {
    /** Adres wewnętrzny usługi kont (zapis rozmów zalogowanych użytkowników); staging 9081, produkcja 9071. */
    url: env("NEXUS_PULSE_ACCOUNTS_URL", "http://127.0.0.1:9081"),
  },
  funkcje: {
    glos: flaga("DANACO_NEXUS_PULSE_FEATURE_VOICE", true),
    tekst: flaga("DANACO_NEXUS_PULSE_FEATURE_TEXT", true),
    wyszukiwanie: flaga("DANACO_NEXUS_PULSE_FEATURE_WEB_SEARCH", true),
    pamiec: flaga("DANACO_NEXUS_PULSE_FEATURE_MEMORY", false),
  },
  model: {
    gatewayUrl: env("NEXUS_PULSE_API_GATEWAY_URL", ""),
    token: () => sekretOpcjonalny("NEXUS_PULSE_API_GATEWAY_TOKEN_FILE"),
    nazwa: env("NEXUS_PULSE_MODEL_NAME", ""),
    maxTokens: liczbaEnv("NEXUS_PULSE_MODEL_MAX_TOKENS", 2048),
    // prompt rozmowy z pliku w konfiguracji konta usługi (zmienne *_FILE, czytane przy każdej sesji — zmiana pliku działa bez restartu);
    // zmienna z samą treścią i krótki neutralny zapas tylko awaryjnie
    systemPrompt: () =>
      sekretOpcjonalny("NEXUS_PULSE_MODEL_SYSTEM_PROMPT_FILE") ||
      env(
        "NEXUS_PULSE_MODEL_SYSTEM_PROMPT",
        "Jesteś Nexus Pulse, asystent głosowy AI; mówisz po polsku, krótko i naturalnie, zwykłym tekstem do przeczytania na głos.",
      ),
  },
  google: {
    keyFile: env("NEXUS_PULSE_GOOGLE_KEY_FILE", ""),
    key: () => sekretOpcjonalny("NEXUS_PULSE_GOOGLE_KEY_FILE"),
    stt: {
      model: env("NEXUS_PULSE_STT_MODEL", "latest_long"),
      jezyk: env("NEXUS_PULSE_STT_LANGUAGE", "pl-PL"),
      probkowanie: liczbaEnv("NEXUS_PULSE_STT_SAMPLE_RATE", 16000),
    },
    tts: {
      tempo: liczbaEnv("NEXUS_PULSE_TTS_SPEAKING_RATE", 1.05),
      // pierwsze zdanie idzie do syntezy samo (szybki start), kolejne w blokach co najmniej tylu znaków — ciągła intonacja
      grupaZnakow: liczbaEnv("NEXUS_PULSE_TTS_GROUP_CHARS", 160),
      model: env("NEXUS_PULSE_TTS_MODEL", "pl-PL-Chirp3-HD"),
      glos: env("NEXUS_PULSE_TTS_VOICE", "pl-PL-Chirp3-HD-Achird"),
      probkowanie: liczbaEnv("NEXUS_PULSE_TTS_SAMPLE_RATE", 24000),
      streaming: flaga("NEXUS_PULSE_TTS_STREAMING", true),
    },
    search: {
      engineId: env("NEXUS_PULSE_SEARCH_ENGINE_ID", ""),
      maxWynikow: liczbaEnv("NEXUS_PULSE_SEARCH_MAX_RESULTS", 5),
    },
  },
  limity: {
    maxWiadomosciNaSesje: liczbaEnv("NEXUS_PULSE_MAX_MESSAGES_PER_SESSION", 200),
    maxDlugoscTekstu: liczbaEnv("NEXUS_PULSE_MAX_TEXT_LENGTH", 4000),
    // zapas czasu na sygnał klienta „glos.odtworzono” ponad szacowaną długość mowy (stan „mowa” → „bezczynny”)
    zapasOdtwarzaniaMs: liczbaEnv("NEXUS_PULSE_PLAYBACK_GRACE_MS", 5000),
  },
} as const;

export type Config = typeof config;
