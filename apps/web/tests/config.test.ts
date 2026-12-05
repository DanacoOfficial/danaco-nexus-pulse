// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/tests/config.test.ts
// Responsibility:   Tests the web configuration module: defaults, valid values and validation errors with variable names.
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
      ui: {
        reconnectDelayMs: 2000,
        listPageSize: 20,
        activityPageSize: 12,
        passwordCheckDebounceMs: 350,
        searchDebounceMs: 300,
        settingsSaveDelayMs: 500,
        shortcutSequenceMs: 900,
        toastMs: 4200,
      },
      limits: {
        maxTitleLength: 120,
        maxNameLength: 60,
        maxInstructionLength: 600,
        passwordMinLength: 8,
        usageDays: 30,
      },
      silence: { defaultMs: 900, minMs: 400, maxMs: 3000 },
      audio: { bufferSize: 4096, chunkMs: 250, silenceThreshold: 0.04, resumeTimeoutMs: 300 },
    });
  });

  it("przyjmuje wartości dla interfejsu i dźwięku", () => {
    const config = loadConfiguration({
      DANACO_NEXUS_PULSE_RECONNECT_DELAY_MS: "5000",
      DANACO_NEXUS_PULSE_LIST_PAGE_SIZE: "50",
      DANACO_NEXUS_PULSE_AUDIO_BUFFER_SIZE: "2048",
      DANACO_NEXUS_PULSE_AUDIO_SILENCE_THRESHOLD: "0.1",
    });
    expect(config.ui).toMatchObject({ reconnectDelayMs: 5000, listPageSize: 50 });
    expect(config.audio).toMatchObject({ bufferSize: 2048, silenceThreshold: 0.1 });
  });

  it("rozmiar bufora spoza potęg dwójki, próg poza zakresem i zakres ciszy odwrócony to błędy", () => {
    expect(problemsOf({ DANACO_NEXUS_PULSE_AUDIO_BUFFER_SIZE: "3000" })[0]).toMatch(
      /AUDIO_BUFFER_SIZE: wartość 3000 nie jest potęgą dwójki/,
    );
    expect(problemsOf({ DANACO_NEXUS_PULSE_AUDIO_SILENCE_THRESHOLD: "2" })[0]).toMatch(
      /AUDIO_SILENCE_THRESHOLD: wartość 2 jest większa niż 1/,
    );
    expect(problemsOf({ DANACO_NEXUS_PULSE_SILENCE_MS_MIN: "4000" })[0]).toMatch(/SILENCE_MS_MIN/);
    const names = problemsOf({
      DANACO_NEXUS_PULSE_RECONNECT_DELAY_MS: "1",
      DANACO_NEXUS_PULSE_LIST_PAGE_SIZE: "0",
      DANACO_NEXUS_PULSE_TOAST_MS: "x",
      DANACO_NEXUS_PULSE_PASSWORD_MIN_LENGTH: "2",
    }).map((problem) => problem.split(":")[0]);
    expect(names).toHaveLength(4);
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
