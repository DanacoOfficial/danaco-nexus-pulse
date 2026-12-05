// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/config.ts
// Responsibility:   Single configuration module of the API service: reads DANACO_NEXUS_PULSE_* values, validates them at startup and exposes typed settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — jedyny moduł konfiguracji: zmienne DANACO_NEXUS_PULSE_* (typ, wartość domyślna albo wymagana,
// walidacja przy starcie). Opis każdej zmiennej jest w .env.example. Sekrety z plików *_FILE.
import {
  readServiceConfiguration,
  readServiceFeatures,
  readStage,
  readVersion,
  type EnvironmentReader,
  type EnvironmentSource,
} from "@nexus-pulse/core";

const DEFAULT_SYSTEM_PROMPT =
  "Jesteś Nexus Pulse, asystent głosowy AI; mówisz po polsku, krótko i naturalnie, zwykłym tekstem do przeczytania na głos.";

export const MODEL_PROTOCOLS = ["anthropic-messages", "openai-chat"] as const;

export function describeConfiguration(env: EnvironmentReader) {
  const promptFile = env.secretFile("MODEL_SYSTEM_PROMPT_FILE", { optional: true });
  const promptText = env.text("MODEL_SYSTEM_PROMPT", { default: DEFAULT_SYSTEM_PROMPT });
  return {
    stage: readStage(env),
    version: readVersion(env),
    http: {
      host: env.text("API_HOST", { default: "127.0.0.1" }),
      port: env.integer("API_PORT", { required: true, min: 1, max: 65535 }),
      wsPath: env.text("WS_PATH", { default: "/ws", pattern: /^\/\S*$/ }),
      // Lista określa źródła dopuszczone do żądań między hostami (dev, aplikacja na innym porcie); produkcja za Caddy: puste.
      corsOrigins: env.list("CORS_ORIGINS", { default: [] }),
      /** Określa największy rozmiar komunikatu WebSocket (bajty); domyślnie wartość biblioteki ws (100 MiB). */
      wsMaxPayloadBytes: env.integer("WS_MAX_PAYLOAD_BYTES", { default: 104857600, min: 1024 }),
    },
    accounts: {
      /** Określa adres wewnętrzny usługi kont (zapis rozmów zalogowanych użytkowników). */
      url: env.url("ACCOUNTS_URL", { required: true }),
      /** Określa limit czasu żądania do usługi kont (ms). */
      timeoutMs: env.integer("ACCOUNTS_TIMEOUT_MS", { default: 4000, min: 100 }),
      /** Ile ostatnich wiadomości wznawianej rozmowy wraca do historii modelu. */
      resumeMessages: env.integer("RESUME_MESSAGES", { default: 20, min: 1 }),
    },
    features: readServiceFeatures(env),
    model: {
      /** Pusty adres bramy oznacza tryb zapasowy bez modelu. */
      gatewayUrl: env.url("API_GATEWAY_URL", { default: "" }),
      token: env.secretFile("API_GATEWAY_TOKEN_FILE", { optional: true }),
      protocol: env.text("MODEL_PROTOCOL", { default: "anthropic-messages", allowed: MODEL_PROTOCOLS }),
      apiVersion: env.text("MODEL_API_VERSION", { default: "2023-06-01" }),
      retries: env.integer("MODEL_RETRIES", { default: 3, min: 0, max: 10 }),
      retryBaseMs: env.integer("MODEL_RETRY_BASE_MS", { default: 1000, min: 10 }),
      retryMaxWaitMs: env.integer("MODEL_RETRY_MAX_WAIT_MS", { default: 8000, min: 10 }),
      systemPrefix: env.text("MODEL_SYSTEM_PREFIX", { default: "" }),
      name: env.text("MODEL_NAME", { default: "" }),
      maxTokens: env.integer("MODEL_MAX_TOKENS", { default: 2048, min: 1 }),
      // Prompt rozmowy pochodzi z pliku (czytany przy każdej sesji — zmiana pliku działa bez restartu); zmienna z treścią służy tylko awaryjnie.
      systemPrompt: () => promptFile() || promptText,
    },
    google: {
      key: env.secretFile("GOOGLE_KEY_FILE", { optional: true }),
      stt: {
        url: env.url("GOOGLE_STT_URL", { default: "https://speech.googleapis.com/v1/speech:recognize" }),
        model: env.text("STT_MODEL", { default: "latest_long" }),
        language: env.text("STT_LANGUAGE", { default: "pl-PL" }),
        sampleRate: env.integer("STT_SAMPLE_RATE", { default: 16000, min: 8000 }),
      },
      tts: {
        url: env.url("GOOGLE_TTS_URL", { default: "https://texttospeech.googleapis.com/v1/text:synthesize" }),
        language: env.text("TTS_LANGUAGE", { default: "pl-PL" }),
        tempo: env.decimal("TTS_SPEAKING_RATE", { default: 1.05, min: 0.25, max: 2 }),
        // Pierwsze zdanie idzie do syntezy samo (szybki start), a kolejne w blokach co najmniej tylu znaków, co zapewnia ciągłą intonację.
        charGroup: env.integer("TTS_GROUP_CHARS", { default: 160, min: 1 }),
        voice: env.text("TTS_VOICE", { default: "pl-PL-Chirp3-HD-Achird" }),
        sampleRate: env.integer("TTS_SAMPLE_RATE", { default: 24000, min: 8000 }),
        streaming: env.flag("TTS_STREAMING", { default: true }),
      },
      search: {
        url: env.url("GOOGLE_SEARCH_URL", { default: "https://www.googleapis.com/customsearch/v1" }),
        language: env.text("SEARCH_LANGUAGE", { default: "pl" }),
        engineId: env.text("SEARCH_ENGINE_ID", { default: "" }),
        maxResults: env.integer("SEARCH_MAX_RESULTS", { default: 5, min: 1, max: 10 }),
      },
    },
    limits: {
      maxMessagesPerSession: env.integer("MAX_MESSAGES_PER_SESSION", { default: 200, min: 1 }),
      maxTextLength: env.integer("MAX_TEXT_LENGTH", { default: 4000, min: 1 }),
      // Zapas czasu na sygnał klienta „voice.played” ponad szacowaną długość mowy obowiązuje przy przejściu ze stanu „mowa” do stanu „bezczynny”.
      playbackSlackMs: env.integer("PLAYBACK_GRACE_MS", { default: 5000, min: 0 }),
      /** Określa najdłuższe oczekiwanie na zgłoszenie końca odtwarzania przez klienta (ms). */
      playbackMaxWaitMs: env.integer("PLAYBACK_MAX_WAIT_MS", { default: 120000, min: 1000 }),
      /** Szacowany czas mowy na jeden znak (ms); z tego liczony jest limit oczekiwania na koniec odtwarzania. */
      playbackMsPerChar: env.integer("PLAYBACK_MS_PER_CHAR", { default: 90, min: 1 }),
      /** Najdłuższa własna instrukcja użytkownika (znaki); ta sama zmienna jest czytana przez usługę kont i aplikację web. */
      maxInstructionLength: env.integer("MAX_INSTRUCTION_LENGTH", { default: 600, min: 1 }),
    },
  } as const;
}

export type Config = ReturnType<typeof describeConfiguration>;

export function loadConfiguration(source?: EnvironmentSource): Config {
  return readServiceConfiguration("services/api", describeConfiguration, source);
}

export const config = loadConfiguration();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
