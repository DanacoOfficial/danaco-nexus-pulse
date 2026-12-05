// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/tests/config.test.ts
// Responsibility:   Implements config.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import { ConfigurationError } from "@nexus-pulse/core/environment";
import { WEB_VARIABLES, loadConfiguration, processSource } from "../src/lib/config";

function problemsOf(source: Record<string, string>): readonly string[] {
  try {
    loadConfiguration(source);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigurationError);
    return (error as ConfigurationError).problems;
  }
  return [];
}

describe("konfiguracja aplikacji web", () => {
  it("bez zmiennych przyjmuje wartości domyślne (adres kontaktowy, język mowy, funkcje włączone)", () => {
    expect(loadConfiguration({})).toEqual({
      publicApiUrl: "",
      publicAccountsUrl: "",
      contactEmail: "support@danaco-group.pl",
      speechLanguage: "pl-PL",
      features: { introAnimation: true, pwaAutoupdate: true },
    });
  });

  it("czyta wartości z przedrostkiem DANACO_NEXUS_PULSE_", () => {
    const config = loadConfiguration({
      DANACO_NEXUS_PULSE_PUBLIC_API_URL: "http://127.0.0.1:9070",
      DANACO_NEXUS_PULSE_CONTACT_EMAIL: "pomoc@example.pl",
      DANACO_NEXUS_PULSE_SPEECH_LANGUAGE: "en-GB",
      DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION: "false",
    });
    expect(config).toMatchObject({
      publicApiUrl: "http://127.0.0.1:9070",
      contactEmail: "pomoc@example.pl",
      speechLanguage: "en-GB",
    });
    expect(config.features.introAnimation).toBe(false);
  });

  it("zła wartość zatrzymuje budowę z nazwą zmiennej", () => {
    const names = problemsOf({
      DANACO_NEXUS_PULSE_PUBLIC_API_URL: "nie adres",
      DANACO_NEXUS_PULSE_CONTACT_EMAIL: "bez-malpy",
      DANACO_NEXUS_PULSE_SPEECH_LANGUAGE: "polski",
      DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE: "kiedyś",
    }).map((problem) => problem.split(":")[0]);
    expect(names).toEqual([
      "DANACO_NEXUS_PULSE_PUBLIC_API_URL",
      "DANACO_NEXUS_PULSE_CONTACT_EMAIL",
      "DANACO_NEXUS_PULSE_SPEECH_LANGUAGE",
      "DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE",
    ]);
  });

  it("źródło procesu obejmuje wszystkie zmienne aplikacji", () => {
    expect(Object.keys(processSource()).sort()).toEqual([...WEB_VARIABLES].sort());
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
