// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/config.test.ts
// Responsibility:   Implements config.test.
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
    expect(config.http).toEqual({ host: "127.0.0.1", port: 9081 });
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
