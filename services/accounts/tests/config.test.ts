// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/config.test.ts
// Responsibility:   Tests the accounts configuration: defaults, valid values, required variables and validation errors.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ConfigurationError } from "@nexus-pulse/core";
import { loadConfiguration } from "../src/config.js";

const SECRET_FILE = fileURLToPath(new URL("../../../tests/fixtures/session-secret.txt", import.meta.url));

const MINIMAL = {
  DANACO_NEXUS_PULSE_ACCOUNTS_PORT: "9081",
  DANACO_NEXUS_PULSE_DB_HOST: "/run/danaco-nexus-pulse-staging",
  DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: SECRET_FILE,
};

function problemsOf(source: Record<string, string>): readonly string[] {
  try {
    loadConfiguration(source);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigurationError);
    return (error as ConfigurationError).problems;
  }
  return [];
}

describe("konfiguracja usługi kont", () => {
  it("przy minimalnym środowisku przyjmuje wartości domyślne", () => {
    const config = loadConfiguration(MINIMAL);
    expect(config.stage).toBe("staging");
    expect(config.http).toMatchObject({ host: "127.0.0.1", port: 9081 });
    expect(config.db).toMatchObject({
      host: "/run/danaco-nexus-pulse-staging",
      port: 5432,
      name: "nexus_pulse",
      user: "danaco_nexus_pulse",
    });
    expect(config.db.password()).toBe("");
    expect(config.session).toMatchObject({ ttlHours: 720, secure: false, cookieName: "nexus_pulse_session" });
    expect(config.session.secret()).toBe("wartosc-testowa-sesji");
    expect(config.limits.registerPerHour).toBe(120);
    expect(config.admin.emails).toEqual([]);
  });

  it("etap produkcyjny zaostrza limit rejestracji i włącza ciasteczko secure", () => {
    const config = loadConfiguration({ ...MINIMAL, DANACO_NEXUS_PULSE_STAGE: "production" });
    expect(config.limits.registerPerHour).toBe(6);
    expect(config.session.secure).toBe(true);
  });

  it("adresy administratorów są małymi literami bez pustych elementów", () => {
    const config = loadConfiguration({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_ADMIN_EMAILS: " Admin@Danaco-Group.pl, ,b@c.pl ",
    });
    expect(config.admin.emails).toEqual(["admin@danaco-group.pl", "b@c.pl"]);
  });

  it("brak wymaganych zmiennych kończy start czytelnym komunikatem (także bez domyślnego sekretu sesji)", () => {
    expect(() => loadConfiguration({})).toThrow(/DANACO_NEXUS_PULSE_ACCOUNTS_PORT: brak wymaganej zmiennej/);
    expect(() => loadConfiguration({})).toThrow(/DANACO_NEXUS_PULSE_DB_HOST: brak wymaganej zmiennej/);
    expect(() => loadConfiguration({})).toThrow(/DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: brak wymaganej zmiennej/);
  });

  it("zła wartość albo brakujący plik sekretu zatrzymuje start", () => {
    const names = problemsOf({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_ACCOUNTS_PORT: "70000",
      DANACO_NEXUS_PULSE_SESSION_TTL_HOURS: "0",
      DANACO_NEXUS_PULSE_LOGIN_ATTEMPTS: "wiele",
      DANACO_NEXUS_PULSE_SESSION_SECRET_FILE: "/nie/ma/pliku",
      DANACO_NEXUS_PULSE_DB_PASSWORD_FILE: "wzgledna",
    }).map((problem) => problem.split(":")[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        "DANACO_NEXUS_PULSE_ACCOUNTS_PORT",
        "DANACO_NEXUS_PULSE_SESSION_TTL_HOURS",
        "DANACO_NEXUS_PULSE_LOGIN_ATTEMPTS",
        "DANACO_NEXUS_PULSE_SESSION_SECRET_FILE",
        "DANACO_NEXUS_PULSE_DB_PASSWORD_FILE",
      ]),
    );
  });
});

describe("konfiguracja usługi kont: limity, rozmiary i interwały", () => {
  it("bez zmiennych przyjmuje dotychczasowe wartości domyślne", () => {
    const config = loadConfiguration(MINIMAL);
    expect(config.http.bodyLimitBytes).toBe(262144);
    expect(config.db).toMatchObject({ poolMax: 10, idleTimeoutMs: 30000 });
    expect(config.paging).toEqual({ defaultSize: 30, maxSize: 100 });
    expect(config.silence).toEqual({ defaultMs: 900, minMs: 400, maxMs: 3000 });
    expect(config.maintenance).toEqual({ sessionPurgeIntervalMs: 3600000, limiterSweepIntervalMs: 600000 });
    expect(config.session.cookieName).toBe("nexus_pulse_session");
    expect(config.limits).toMatchObject({
      passwordChecksPerMinute: 60,
      passwordMinLength: 8,
      passwordMaxLength: 200,
      maxTitleLength: 120,
      autoTitleLength: 60,
      maxMessageLength: 8000,
      maxSearchLength: 80,
      maxCommentLength: 1000,
      maxNameLength: 60,
      maxInstructionLength: 600,
      maxSources: 8,
      maxSourceUrlLength: 2000,
      maxSourceTitleLength: 200,
      maxSourceSnippetLength: 400,
      previewLength: 200,
      searchExcerptLength: 300,
      usageDefaultDays: 30,
      usageMaxDays: 365,
    });
  });

  it("przyjmuje poprawne wartości z środowiska", () => {
    const config = loadConfiguration({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_DB_POOL_MAX: "25",
      DANACO_NEXUS_PULSE_PAGE_SIZE_DEFAULT: "10",
      DANACO_NEXUS_PULSE_PAGE_SIZE_MAX: "50",
      DANACO_NEXUS_PULSE_SESSION_COOKIE_NAME: "inna_sesja",
      DANACO_NEXUS_PULSE_SILENCE_MS_DEFAULT: "1000",
    });
    expect(config.db.poolMax).toBe(25);
    expect(config.paging).toEqual({ defaultSize: 10, maxSize: 50 });
    expect(config.session.cookieName).toBe("inna_sesja");
    expect(config.silence.defaultMs).toBe(1000);
  });

  it("zła wartość zatrzymuje start z nazwą zmiennej", () => {
    const names = problemsOf({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_BODY_LIMIT_BYTES: "10",
      DANACO_NEXUS_PULSE_DB_POOL_MAX: "0",
      DANACO_NEXUS_PULSE_DB_IDLE_TIMEOUT_MS: "-1",
      DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH: "3",
      DANACO_NEXUS_PULSE_MAX_SOURCES: "wiele",
      DANACO_NEXUS_PULSE_USAGE_MAX_DAYS: "0",
      DANACO_NEXUS_PULSE_SESSION_PURGE_INTERVAL_MS: "5",
      DANACO_NEXUS_PULSE_SESSION_COOKIE_NAME: "zła nazwa",
    }).map((problem) => problem.split(":")[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        "DANACO_NEXUS_PULSE_BODY_LIMIT_BYTES",
        "DANACO_NEXUS_PULSE_DB_POOL_MAX",
        "DANACO_NEXUS_PULSE_DB_IDLE_TIMEOUT_MS",
        "DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH",
        "DANACO_NEXUS_PULSE_MAX_SOURCES",
        "DANACO_NEXUS_PULSE_USAGE_MAX_DAYS",
        "DANACO_NEXUS_PULSE_SESSION_PURGE_INTERVAL_MS",
        "DANACO_NEXUS_PULSE_SESSION_COOKIE_NAME",
      ]),
    );
  });

  it("domyślny rozmiar strony większy od największego jest błędem", () => {
    expect(problemsOf({ ...MINIMAL, DANACO_NEXUS_PULSE_PAGE_SIZE_DEFAULT: "200" })[0]).toMatch(
      /PAGE_SIZE_DEFAULT: wartość 200 przekracza DANACO_NEXUS_PULSE_PAGE_SIZE_MAX \(100\)/,
    );
  });

  it("zakres ciszy: odwrócony i domyślna poza zakresem to błędy", () => {
    expect(problemsOf({ ...MINIMAL, DANACO_NEXUS_PULSE_SILENCE_MS_MIN: "5000" })[0]).toMatch(
      /SILENCE_MS_MIN: wartość 5000 przekracza/,
    );
    expect(problemsOf({ ...MINIMAL, DANACO_NEXUS_PULSE_SILENCE_MS_DEFAULT: "100" })[0]).toMatch(
      /SILENCE_MS_DEFAULT: wartość 100 leży poza zakresem 400-3000/,
    );
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
