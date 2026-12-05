// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/config.ts
// Responsibility:   Single configuration module of the accounts service: reads DANACO_NEXUS_PULSE_* values, validates them at startup and exposes typed settings.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — jedyny moduł konfiguracji: zmienne DANACO_NEXUS_PULSE_* (typ, wartość domyślna albo wymagana,
// walidacja przy starcie). Opis każdej zmiennej jest w .env.example. Hasło bazy i sekret sesji z plików *_FILE.
import {
  readServiceConfiguration,
  readStage,
  readVersion,
  type EnvironmentReader,
  type EnvironmentSource,
} from "@nexus-pulse/core";

/** Rozmiary stron listowych: domyślny nie może przekraczać największego. */
function pagingChecked(env: EnvironmentReader): { readonly defaultSize: number; readonly maxSize: number } {
  const defaultSize = env.integer("PAGE_SIZE_DEFAULT", { default: 30, min: 1 });
  const maxSize = env.integer("PAGE_SIZE_MAX", { default: 100, min: 1 });
  if (defaultSize > maxSize)
    env.invalid("PAGE_SIZE_DEFAULT", `wartość ${defaultSize} przekracza DANACO_NEXUS_PULSE_PAGE_SIZE_MAX (${maxSize})`);
  return { defaultSize, maxSize };
}

/** Zakres ciszy: najmniejsza wartość nie może przekraczać największej, a domyślna musi mieścić się w zakresie. */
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

export function describeConfiguration(env: EnvironmentReader) {
  const stage = readStage(env);
  return {
    stage,
    version: readVersion(env),
    http: {
      host: env.text("ACCOUNTS_HOST", { default: "127.0.0.1" }),
      port: env.integer("ACCOUNTS_PORT", { required: true, min: 1, max: 65535 }),
      /** Największy rozmiar treści żądania (bajty). */
      bodyLimitBytes: env.integer("BODY_LIMIT_BYTES", { default: 262144, min: 1024 }),
    },
    db: {
      host: env.text("DB_HOST", { required: true }),
      port: env.integer("DB_PORT", { default: 5432, min: 1, max: 65535 }),
      name: env.text("DB_NAME", { default: "nexus_pulse" }),
      user: env.text("DB_USER", { default: "danaco_nexus_pulse" }),
      password: env.secretFile("DB_PASSWORD_FILE", { optional: true }),
      poolMax: env.integer("DB_POOL_MAX", { default: 10, min: 1, max: 500 }),
      idleTimeoutMs: env.integer("DB_IDLE_TIMEOUT_MS", { default: 30000, min: 0 }),
    },
    admin: {
      /** Adresy e-mail kont, które dostają rolę administratora przy logowaniu. */
      emails: env.list("ADMIN_EMAILS", { default: [] }).map((email) => email.toLowerCase()),
    },
    limits: {
      loginPerWindow: env.integer("LOGIN_ATTEMPTS", { default: 8, min: 1 }),
      loginWindowMinutes: env.integer("LOGIN_WINDOW_MINUTES", { default: 10, min: 1 }),
      registerPerHour: env.integer("REGISTER_PER_HOUR", { default: stage === "production" ? 6 : 120, min: 1 }),
      writesPerMinute: env.integer("WRITES_PER_MINUTE", { default: 120, min: 1 }),
      passwordChecksPerMinute: env.integer("PASSWORD_CHECKS_PER_MINUTE", { default: 60, min: 1 }),
      maxConversationsPerAccount: env.integer("MAX_CONVERSATIONS", { default: 2000, min: 1 }),
      passwordMinLength: env.integer("PASSWORD_MIN_LENGTH", { default: 8, min: 6, max: 128 }),
      passwordMaxLength: env.integer("PASSWORD_MAX_LENGTH", { default: 200, min: 16, max: 1024 }),
      maxTitleLength: env.integer("MAX_TITLE_LENGTH", { default: 120, min: 10 }),
      autoTitleLength: env.integer("AUTO_TITLE_LENGTH", { default: 60, min: 10 }),
      maxMessageLength: env.integer("MAX_MESSAGE_LENGTH", { default: 8000, min: 100 }),
      maxSearchLength: env.integer("MAX_SEARCH_LENGTH", { default: 80, min: 1 }),
      maxCommentLength: env.integer("MAX_COMMENT_LENGTH", { default: 1000, min: 1 }),
      maxNameLength: env.integer("MAX_NAME_LENGTH", { default: 60, min: 1 }),
      maxInstructionLength: env.integer("MAX_INSTRUCTION_LENGTH", { default: 600, min: 1 }),
      maxSources: env.integer("MAX_SOURCES", { default: 8, min: 0, max: 50 }),
      maxSourceUrlLength: env.integer("MAX_SOURCE_URL_LENGTH", { default: 2000, min: 10 }),
      maxSourceTitleLength: env.integer("MAX_SOURCE_TITLE_LENGTH", { default: 200, min: 1 }),
      maxSourceSnippetLength: env.integer("MAX_SOURCE_SNIPPET_LENGTH", { default: 400, min: 1 }),
      previewLength: env.integer("PREVIEW_LENGTH", { default: 200, min: 1 }),
      searchExcerptLength: env.integer("SEARCH_EXCERPT_LENGTH", { default: 300, min: 1 }),
      usageDefaultDays: env.integer("USAGE_DEFAULT_DAYS", { default: 30, min: 1 }),
      usageMaxDays: env.integer("USAGE_MAX_DAYS", { default: 365, min: 1 }),
    },
    paging: pagingChecked(env),
    silence: silenceChecked(env),
    maintenance: {
      sessionPurgeIntervalMs: env.integer("SESSION_PURGE_INTERVAL_MS", { default: 3600000, min: 1000 }),
      limiterSweepIntervalMs: env.integer("LIMITER_SWEEP_INTERVAL_MS", { default: 600000, min: 1000 }),
    },
    session: {
      secret: env.secretFile("SESSION_SECRET_FILE", { required: true }),
      ttlHours: env.integer("SESSION_TTL_HOURS", { default: 720, min: 1 }),
      cookieName: env.text("SESSION_COOKIE_NAME", { default: "nexus_pulse_session", pattern: /^[A-Za-z0-9_-]{1,64}$/ }),
      secure: stage === "production",
    },
  } as const;
}

export type Config = ReturnType<typeof describeConfiguration>;

export function loadConfiguration(source?: EnvironmentSource): Config {
  return readServiceConfiguration("services/accounts", describeConfiguration, source);
}

export const config = loadConfiguration();

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
