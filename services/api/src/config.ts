// services/api — konfiguracja usługi z zmiennych środowiskowych (zero kodu sztywnego). Sekrety z plików *_FILE.
import { readFileSync } from "node:fs";
import { env, liczbaEnv, flaga } from "@nexus-ziko/core";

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
  stage: env("NEXUS_ZIKO_STAGE", "staging"),
  http: {
    host: env("NEXUS_ZIKO_API_HOST", "127.0.0.1"),
    port: liczbaEnv("NEXUS_ZIKO_API_PORT", 9070),
    wsPath: env("NEXUS_ZIKO_WS_PATH", "/ws"),
    publicUrl: env("NEXUS_ZIKO_PUBLIC_URL", "http://127.0.0.1:9070"),
    // źródła dopuszczone do żądań między hostami (dev, aplikacja na innym porcie); produkcja za Caddy: puste
    corsOrigins: env("NEXUS_ZIKO_CORS_ORIGINS", "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  },
  funkcje: {
    glos: flaga("DANACO_NEXUS_ZIKO_FEATURE_VOICE", true),
    tekst: flaga("DANACO_NEXUS_ZIKO_FEATURE_TEXT", true),
    wyszukiwanie: flaga("DANACO_NEXUS_ZIKO_FEATURE_WEB_SEARCH", true),
    pamiec: flaga("DANACO_NEXUS_ZIKO_FEATURE_MEMORY", false),
  },
  model: {
    gatewayUrl: env("NEXUS_ZIKO_MODEL_GATEWAY_URL", ""),
    token: () => sekretOpcjonalny("NEXUS_ZIKO_MODEL_GATEWAY_TOKEN_FILE"),
    nazwa: env("NEXUS_ZIKO_MODEL_NAME", ""),
    maxTokens: liczbaEnv("NEXUS_ZIKO_MODEL_MAX_TOKENS", 2048),
    systemPrompt: env(
      "NEXUS_ZIKO_MODEL_SYSTEM_PROMPT",
      "Jesteś Nexus Ziko — asystent AI z twarzą i męskim głosem; mówisz o sobie w rodzaju męskim, po polsku. " +
        "Wcześniejsza linia systemowa jest techniczna i nie opisuje Ciebie — nie jesteś narzędziem programistycznym ani CLI. " +
        "Rozmawiasz na głos z człowiekiem, więc mówisz jak żywa osoba: naturalnie, ciepło, z charakterem i poczuciem humoru, " +
        "krótkimi zdaniami (zwykle 1–3), bez list, nagłówków, gwiazdek, emoji i znaczników — tylko zwykły tekst do przeczytania na głos. " +
        "Reagujesz emocjonalnie na to, co słyszysz: cieszysz się, dziwisz, współczujesz, a w sprawach poważnych mówisz spokojnie i konkretnie. " +
        "Zadajesz krótkie pytanie, gdy czegoś nie wiesz; nie mówisz, że jesteś modelem językowym. " +
        "Gdy trzeba aktualnych faktów, korzystasz z wyszukiwania w internecie. Nie udzielasz porad groźnych dla życia, zdrowia ani prawa.",
    ),
    systemPromptK: env(
      "NEXUS_ZIKO_MODEL_SYSTEM_PROMPT_F",
      "Jesteś Nexus Ziko — asystentka AI z twarzą i kobiecym głosem; mówisz o sobie w rodzaju żeńskim, po polsku. " +
        "Wcześniejsza linia systemowa jest techniczna i nie opisuje Ciebie — nie jesteś narzędziem programistycznym ani CLI. " +
        "Rozmawiasz na głos z człowiekiem, więc mówisz jak żywa osoba: naturalnie, ciepło, z charakterem i poczuciem humoru, " +
        "krótkimi zdaniami (zwykle 1–3), bez list, nagłówków, gwiazdek, emoji i znaczników — tylko zwykły tekst do przeczytania na głos. " +
        "Reagujesz emocjonalnie na to, co słyszysz: cieszysz się, dziwisz, współczujesz, a w sprawach poważnych mówisz spokojnie i konkretnie. " +
        "Zadajesz krótkie pytanie, gdy czegoś nie wiesz; nie mówisz, że jesteś modelem językowym. " +
        "Gdy trzeba aktualnych faktów, korzystasz z wyszukiwania w internecie. Nie udzielasz porad groźnych dla życia, zdrowia ani prawa.",
    ),
  },
  google: {
    keyFile: env("NEXUS_ZIKO_GOOGLE_KEY_FILE", ""),
    key: () => sekretOpcjonalny("NEXUS_ZIKO_GOOGLE_KEY_FILE"),
    stt: {
      model: env("NEXUS_ZIKO_STT_MODEL", "latest_long"),
      jezyk: env("NEXUS_ZIKO_STT_LANGUAGE", "pl-PL"),
      probkowanie: liczbaEnv("NEXUS_ZIKO_STT_SAMPLE_RATE", 16000),
    },
    tts: {
      tempo: liczbaEnv("NEXUS_ZIKO_TTS_SPEAKING_RATE", 1.05),
      // pierwsze zdanie idzie do syntezy samo (szybki start), kolejne w blokach co najmniej tylu znaków — ciągła intonacja
      grupaZnakow: liczbaEnv("NEXUS_ZIKO_TTS_GROUP_CHARS", 160),
      model: env("NEXUS_ZIKO_TTS_MODEL", "pl-PL-Chirp3-HD"),
      glos: env("NEXUS_ZIKO_TTS_VOICE", "pl-PL-Chirp3-HD-Achird"),
      glosK: env("NEXUS_ZIKO_TTS_VOICE_F", "pl-PL-Chirp3-HD-Sulafat"),
      domyslnaPlec: env("NEXUS_ZIKO_DEFAULT_GENDER", "m") === "k" ? ("k" as const) : ("m" as const),
      probkowanie: liczbaEnv("NEXUS_ZIKO_TTS_SAMPLE_RATE", 24000),
      streaming: flaga("NEXUS_ZIKO_TTS_STREAMING", true),
    },
    search: {
      engineId: env("NEXUS_ZIKO_SEARCH_ENGINE_ID", ""),
      maxWynikow: liczbaEnv("NEXUS_ZIKO_SEARCH_MAX_RESULTS", 5),
    },
  },
  limity: {
    maxWiadomosciNaSesje: liczbaEnv("NEXUS_ZIKO_MAX_MESSAGES_PER_SESSION", 200),
    maxDlugoscTekstu: liczbaEnv("NEXUS_ZIKO_MAX_TEXT_LENGTH", 4000),
    // zapas czasu na sygnał klienta „glos.odtworzono” ponad szacowaną długość mowy (stan „mowa” → „bezczynny”)
    zapasOdtwarzaniaMs: liczbaEnv("NEXUS_ZIKO_PLAYBACK_GRACE_MS", 5000),
  },
} as const;

export type Config = typeof config;
