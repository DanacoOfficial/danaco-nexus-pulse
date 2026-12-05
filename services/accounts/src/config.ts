// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/config.ts
// Responsibility:   Implements config.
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

export function describeConfiguration(env: EnvironmentReader) {
  const stage = readStage(env);
  return {
    stage,
    version: readVersion(env),
    http: {
      host: env.text("ACCOUNTS_HOST", { default: "127.0.0.1" }),
      port: env.integer("ACCOUNTS_PORT", { required: true, min: 1, max: 65535 }),
    },
    db: {
      host: env.text("DB_HOST", { required: true }),
      port: env.integer("DB_PORT", { default: 5432, min: 1, max: 65535 }),
      name: env.text("DB_NAME", { default: "nexus_pulse" }),
      user: env.text("DB_USER", { default: "danaco_nexus_pulse" }),
      password: env.secretFile("DB_PASSWORD_FILE", { optional: true }),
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
      maxConversationsPerAccount: env.integer("MAX_CONVERSATIONS", { default: 2000, min: 1 }),
    },
    session: {
      secret: env.secretFile("SESSION_SECRET_FILE", { required: true }),
      ttlHours: env.integer("SESSION_TTL_HOURS", { default: 720, min: 1 }),
      cookieName: "nexus_pulse_session",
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
