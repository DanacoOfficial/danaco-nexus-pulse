// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/config.ts
// Responsibility:   Single configuration module of the web app: reads DANACO_NEXUS_PULSE_* values at build time, validates them and exposes typed settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// apps/web — jedyny moduł konfiguracji aplikacji: zmienne DANACO_NEXUS_PULSE_* (typ, wartość domyślna, walidacja).
// Wartości są wstawiane przy budowie (`env` w next.config.ts), więc błędna wartość zatrzymuje budowę, a w przeglądarce
// czytana jest już zwalidowana. Odwołania `process.env.NAZWA` muszą być dosłowne, bo tylko takie Next podmienia.
// Opis każdej zmiennej jest w .env.example. PORT i HOSTNAME serwera standalone czyta sam Next.js (nie kod aplikacji).
import { readConfiguration, type EnvironmentReader, type EnvironmentSource } from "@nexus-pulse/core/environment";

/** Zmienne aplikacji web; lista jest też źródłem kluczy `env` w next.config.ts. */
export const WEB_VARIABLES = [
  "DANACO_NEXUS_PULSE_PUBLIC_API_URL",
  "DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL",
  "DANACO_NEXUS_PULSE_CONTACT_EMAIL",
  "DANACO_NEXUS_PULSE_SPEECH_LANGUAGE",
  "DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION",
  "DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE",
  "DANACO_NEXUS_PULSE_RECONNECT_DELAY_MS",
  "DANACO_NEXUS_PULSE_LIST_PAGE_SIZE",
  "DANACO_NEXUS_PULSE_ACTIVITY_PAGE_SIZE",
  "DANACO_NEXUS_PULSE_SEARCH_DEBOUNCE_MS",
  "DANACO_NEXUS_PULSE_SETTINGS_SAVE_DELAY_MS",
  "DANACO_NEXUS_PULSE_SHORTCUT_SEQUENCE_MS",
  "DANACO_NEXUS_PULSE_TOAST_MS",
  "DANACO_NEXUS_PULSE_MAX_TITLE_LENGTH",
  "DANACO_NEXUS_PULSE_MAX_NAME_LENGTH",
  "DANACO_NEXUS_PULSE_PASSWORD_CHECK_DEBOUNCE_MS",
  "DANACO_NEXUS_PULSE_MAX_INSTRUCTION_LENGTH",
  "DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH",
  "DANACO_NEXUS_PULSE_USAGE_DEFAULT_DAYS",
  "DANACO_NEXUS_PULSE_SILENCE_MS_DEFAULT",
  "DANACO_NEXUS_PULSE_SILENCE_MS_MIN",
  "DANACO_NEXUS_PULSE_SILENCE_MS_MAX",
  "DANACO_NEXUS_PULSE_AUDIO_BUFFER_SIZE",
  "DANACO_NEXUS_PULSE_AUDIO_CHUNK_MS",
  "DANACO_NEXUS_PULSE_AUDIO_SILENCE_THRESHOLD",
  "DANACO_NEXUS_PULSE_AUDIO_RESUME_TIMEOUT_MS",
] as const;

/** Źródło ze zmiennymi procesu budowy (dosłowne odwołania, żeby Next mógł je podmienić). */
export function processSource(): EnvironmentSource {
  return {
    DANACO_NEXUS_PULSE_PUBLIC_API_URL: process.env.DANACO_NEXUS_PULSE_PUBLIC_API_URL,
    DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL: process.env.DANACO_NEXUS_PULSE_PUBLIC_ACCOUNTS_URL,
    DANACO_NEXUS_PULSE_CONTACT_EMAIL: process.env.DANACO_NEXUS_PULSE_CONTACT_EMAIL,
    DANACO_NEXUS_PULSE_SPEECH_LANGUAGE: process.env.DANACO_NEXUS_PULSE_SPEECH_LANGUAGE,
    DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION: process.env.DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION,
    DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE: process.env.DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE,
    DANACO_NEXUS_PULSE_RECONNECT_DELAY_MS: process.env.DANACO_NEXUS_PULSE_RECONNECT_DELAY_MS,
    DANACO_NEXUS_PULSE_LIST_PAGE_SIZE: process.env.DANACO_NEXUS_PULSE_LIST_PAGE_SIZE,
    DANACO_NEXUS_PULSE_ACTIVITY_PAGE_SIZE: process.env.DANACO_NEXUS_PULSE_ACTIVITY_PAGE_SIZE,
    DANACO_NEXUS_PULSE_SEARCH_DEBOUNCE_MS: process.env.DANACO_NEXUS_PULSE_SEARCH_DEBOUNCE_MS,
    DANACO_NEXUS_PULSE_SETTINGS_SAVE_DELAY_MS: process.env.DANACO_NEXUS_PULSE_SETTINGS_SAVE_DELAY_MS,
    DANACO_NEXUS_PULSE_SHORTCUT_SEQUENCE_MS: process.env.DANACO_NEXUS_PULSE_SHORTCUT_SEQUENCE_MS,
    DANACO_NEXUS_PULSE_TOAST_MS: process.env.DANACO_NEXUS_PULSE_TOAST_MS,
    DANACO_NEXUS_PULSE_MAX_TITLE_LENGTH: process.env.DANACO_NEXUS_PULSE_MAX_TITLE_LENGTH,
    DANACO_NEXUS_PULSE_MAX_NAME_LENGTH: process.env.DANACO_NEXUS_PULSE_MAX_NAME_LENGTH,
    DANACO_NEXUS_PULSE_PASSWORD_CHECK_DEBOUNCE_MS: process.env.DANACO_NEXUS_PULSE_PASSWORD_CHECK_DEBOUNCE_MS,
    DANACO_NEXUS_PULSE_MAX_INSTRUCTION_LENGTH: process.env.DANACO_NEXUS_PULSE_MAX_INSTRUCTION_LENGTH,
    DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH: process.env.DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH,
    DANACO_NEXUS_PULSE_USAGE_DEFAULT_DAYS: process.env.DANACO_NEXUS_PULSE_USAGE_DEFAULT_DAYS,
    DANACO_NEXUS_PULSE_SILENCE_MS_DEFAULT: process.env.DANACO_NEXUS_PULSE_SILENCE_MS_DEFAULT,
    DANACO_NEXUS_PULSE_SILENCE_MS_MIN: process.env.DANACO_NEXUS_PULSE_SILENCE_MS_MIN,
    DANACO_NEXUS_PULSE_SILENCE_MS_MAX: process.env.DANACO_NEXUS_PULSE_SILENCE_MS_MAX,
    DANACO_NEXUS_PULSE_AUDIO_BUFFER_SIZE: process.env.DANACO_NEXUS_PULSE_AUDIO_BUFFER_SIZE,
    DANACO_NEXUS_PULSE_AUDIO_CHUNK_MS: process.env.DANACO_NEXUS_PULSE_AUDIO_CHUNK_MS,
    DANACO_NEXUS_PULSE_AUDIO_SILENCE_THRESHOLD: process.env.DANACO_NEXUS_PULSE_AUDIO_SILENCE_THRESHOLD,
    DANACO_NEXUS_PULSE_AUDIO_RESUME_TIMEOUT_MS: process.env.DANACO_NEXUS_PULSE_AUDIO_RESUME_TIMEOUT_MS,
  };
}

/** Zakres ciszy (te same zmienne czyta services/accounts): najmniejsza nie przekracza największej, domyślna mieści się w zakresie. */
function silenceChecked(env: EnvironmentReader): {
  readonly defaultMs: number;
  readonly minMs: number;
  readonly maxMs: number;
} {
  const minMs = env.integer("SILENCE_MS_MIN", { default: 400, min: 100 });
  const maxMs = env.integer("SILENCE_MS_MAX", { default: 3000, min: 100 });
  const defaultMs = env.integer("SILENCE_MS_DEFAULT", { default: 900, min: 100 });
  if (minMs > maxMs)
    env.invalid("SILENCE_MS_MIN", `wartość ${minMs} przekracza DANACO_NEXUS_PULSE_SILENCE_MS_MAX (${maxMs})`);
  else if (defaultMs < minMs || defaultMs > maxMs)
    env.invalid("SILENCE_MS_DEFAULT", `wartość ${defaultMs} leży poza zakresem ${minMs}-${maxMs}`);
  return { defaultMs, minMs, maxMs };
}

/** Parametry przechwytywania dźwięku; rozmiar bufora musi być potęgą dwójki (wymóg ScriptProcessorNode). */
function audioChecked(env: EnvironmentReader): {
  readonly bufferSize: number;
  readonly chunkMs: number;
  readonly silenceThreshold: number;
  readonly resumeTimeoutMs: number;
} {
  const bufferSize = env.integer("AUDIO_BUFFER_SIZE", { default: 4096, min: 256, max: 16384 });
  if ((bufferSize & (bufferSize - 1)) !== 0)
    env.invalid("AUDIO_BUFFER_SIZE", `wartość ${bufferSize} nie jest potęgą dwójki`);
  return {
    bufferSize,
    chunkMs: env.integer("AUDIO_CHUNK_MS", { default: 250, min: 50, max: 2000 }),
    silenceThreshold: env.decimal("AUDIO_SILENCE_THRESHOLD", { default: 0.04, min: 0.001, max: 1 }),
    resumeTimeoutMs: env.integer("AUDIO_RESUME_TIMEOUT_MS", { default: 300, min: 0 }),
  };
}

export function describeConfiguration(env: EnvironmentReader) {
  return {
    /** Adres API czasu rzeczywistego dla przeglądarki; pusty = ten sam host (Caddy kieruje /ws i /api). */
    publicApiUrl: env.url("PUBLIC_API_URL", { default: "" }),
    /** Określa adres usługi kont dla przeglądarki; pusty adres oznacza ten sam host. */
    publicAccountsUrl: env.url("PUBLIC_ACCOUNTS_URL", { default: "" }),
    /** Określa adres kontaktowy pokazywany na stronie pomocy. */
    contactEmail: env.text("CONTACT_EMAIL", {
      default: "support@danaco-group.pl",
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    }),
    /** Określa język rozpoznawania mowy wysyłany przy starcie sesji. */
    speechLanguage: env.text("SPEECH_LANGUAGE", { default: "pl-PL", pattern: /^[a-z]{2,3}-[A-Z]{2}$/ }),
    features: {
      introAnimation: env.flag("FEATURE_INTRO_ANIMATION", { default: true }),
      pwaAutoupdate: env.flag("FEATURE_PWA_AUTOUPDATE", { default: true }),
    },
    ui: {
      reconnectDelayMs: env.integer("RECONNECT_DELAY_MS", { default: 2000, min: 100 }),
      listPageSize: env.integer("LIST_PAGE_SIZE", { default: 20, min: 1, max: 100 }),
      activityPageSize: env.integer("ACTIVITY_PAGE_SIZE", { default: 12, min: 1, max: 100 }),
      passwordCheckDebounceMs: env.integer("PASSWORD_CHECK_DEBOUNCE_MS", { default: 350, min: 0 }),
      searchDebounceMs: env.integer("SEARCH_DEBOUNCE_MS", { default: 300, min: 0 }),
      settingsSaveDelayMs: env.integer("SETTINGS_SAVE_DELAY_MS", { default: 500, min: 0 }),
      shortcutSequenceMs: env.integer("SHORTCUT_SEQUENCE_MS", { default: 900, min: 100 }),
      toastMs: env.integer("TOAST_MS", { default: 4200, min: 500 }),
    },
    /** Limity wspólne z usługą kont: te same zmienne czyta services/accounts. */
    limits: {
      maxTitleLength: env.integer("MAX_TITLE_LENGTH", { default: 120, min: 10 }),
      maxNameLength: env.integer("MAX_NAME_LENGTH", { default: 60, min: 1 }),
      maxInstructionLength: env.integer("MAX_INSTRUCTION_LENGTH", { default: 600, min: 1 }),
      passwordMinLength: env.integer("PASSWORD_MIN_LENGTH", { default: 8, min: 6, max: 128 }),
      usageDays: env.integer("USAGE_DEFAULT_DAYS", { default: 30, min: 1 }),
    },
    silence: silenceChecked(env),
    audio: audioChecked(env),
  } as const;
}

export type WebConfig = ReturnType<typeof describeConfiguration>;

export function loadConfiguration(source: EnvironmentSource = processSource()): WebConfig {
  return readConfiguration("apps/web", describeConfiguration, source);
}

export const webConfig = loadConfiguration();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
