// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/tests/config.test.ts
// Responsibility:   Tests the API configuration: defaults, valid values, required variables and validation errors.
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
  DANACO_NEXUS_PULSE_API_PORT: "9080",
  DANACO_NEXUS_PULSE_ACCOUNTS_URL: "http://127.0.0.1:9081",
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

describe("konfiguracja usługi api", () => {
  it("przy minimalnym środowisku przyjmuje wartości domyślne", () => {
    const config = loadConfiguration(MINIMAL);
    expect(config.stage).toBe("staging");
    expect(config.http).toMatchObject({ host: "127.0.0.1", port: 9080, wsPath: "/ws", corsOrigins: [] });
    expect(config.accounts.url).toBe("http://127.0.0.1:9081");
    expect(config.features).toEqual({ voice: true, text: true, search: true, memory: false });
    expect(config.model).toMatchObject({
      gatewayUrl: "",
      protocol: "anthropic-messages",
      apiVersion: "2023-06-01",
      retries: 3,
      maxTokens: 2048,
    });
    expect(config.model.systemPrompt()).toContain("Nexus Pulse");
  });

  it("adresy Google API, język STT i osobny język TTS pochodzą z konfiguracji", () => {
    const config = loadConfiguration({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_STT_LANGUAGE: "en-GB",
      DANACO_NEXUS_PULSE_TTS_LANGUAGE: "de-DE",
      DANACO_NEXUS_PULSE_GOOGLE_TTS_URL: "http://127.0.0.1:1/tts",
    });
    expect(config.google.stt.language).toBe("en-GB");
    expect(config.google.tts.language).toBe("de-DE");
    expect(config.google.tts.url).toBe("http://127.0.0.1:1/tts");
    expect(loadConfiguration(MINIMAL).google.stt.url).toBe("https://speech.googleapis.com/v1/speech:recognize");
    expect(loadConfiguration(MINIMAL).google.tts.language).toBe("pl-PL");
  });

  it("brak wymaganych zmiennych kończy start czytelnym komunikatem", () => {
    expect(() => loadConfiguration({})).toThrow(/DANACO_NEXUS_PULSE_API_PORT: brak wymaganej zmiennej/);
    expect(() => loadConfiguration({})).toThrow(/DANACO_NEXUS_PULSE_ACCOUNTS_URL: brak wymaganej zmiennej/);
    expect(() => loadConfiguration({})).toThrow(/\(services\/api\)/);
  });

  it("zła wartość zatrzymuje start z nazwą zmiennej", () => {
    const problems = problemsOf({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_API_PORT: "abc",
      DANACO_NEXUS_PULSE_MODEL_PROTOCOL: "inny",
      DANACO_NEXUS_PULSE_TTS_SPEAKING_RATE: "9",
      DANACO_NEXUS_PULSE_GOOGLE_STT_URL: "ftp://serwer",
      DANACO_NEXUS_PULSE_STAGE: "test",
      DANACO_NEXUS_PULSE_FEATURE_VOICE: "może",
      DANACO_NEXUS_PULSE_WS_PATH: "ws",
    });
    const names = problems.map((problem) => problem.split(":")[0]);
    expect(names).toEqual(
      expect.arrayContaining([
        "DANACO_NEXUS_PULSE_API_PORT",
        "DANACO_NEXUS_PULSE_MODEL_PROTOCOL",
        "DANACO_NEXUS_PULSE_TTS_SPEAKING_RATE",
        "DANACO_NEXUS_PULSE_GOOGLE_STT_URL",
        "DANACO_NEXUS_PULSE_STAGE",
        "DANACO_NEXUS_PULSE_FEATURE_VOICE",
        "DANACO_NEXUS_PULSE_WS_PATH",
      ]),
    );
  });

  it("nieistniejący plik sekretu jest błędem startu, a istniejący czyta się przy każdym wywołaniu", () => {
    expect(problemsOf({ ...MINIMAL, DANACO_NEXUS_PULSE_GOOGLE_KEY_FILE: "/nie/ma/pliku" })[0]).toMatch(
      /GOOGLE_KEY_FILE: plik/,
    );
    const config = loadConfiguration({ ...MINIMAL, DANACO_NEXUS_PULSE_MODEL_SYSTEM_PROMPT_FILE: SECRET_FILE });
    expect(config.model.systemPrompt()).toBe("wartosc-testowa-sesji");
  });

  it("limity czasu, ponowień i rozmiarów mają dotychczasowe wartości domyślne", () => {
    const config = loadConfiguration(MINIMAL);
    expect(config.http.wsMaxPayloadBytes).toBe(104857600);
    expect(config.accounts).toMatchObject({ timeoutMs: 4000, resumeMessages: 20 });
    expect(config.model).toMatchObject({ retryBaseMs: 1000, retryMaxWaitMs: 8000 });
    expect(config.limits).toMatchObject({
      playbackSlackMs: 5000,
      playbackMaxWaitMs: 120000,
      playbackMsPerChar: 90,
      maxInstructionLength: 600,
      maxTextLength: 4000,
    });
  });

  it("nowe zmienne przyjmują poprawne wartości, a złe zatrzymują start", () => {
    const config = loadConfiguration({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_ACCOUNTS_TIMEOUT_MS: "2500",
      DANACO_NEXUS_PULSE_PLAYBACK_MS_PER_CHAR: "70",
    });
    expect(config.accounts.timeoutMs).toBe(2500);
    expect(config.limits.playbackMsPerChar).toBe(70);
    const names = problemsOf({
      ...MINIMAL,
      DANACO_NEXUS_PULSE_ACCOUNTS_TIMEOUT_MS: "10",
      DANACO_NEXUS_PULSE_RESUME_MESSAGES: "0",
      DANACO_NEXUS_PULSE_MODEL_RETRY_BASE_MS: "x",
      DANACO_NEXUS_PULSE_MODEL_RETRY_MAX_WAIT_MS: "1",
      DANACO_NEXUS_PULSE_PLAYBACK_MAX_WAIT_MS: "5",
      DANACO_NEXUS_PULSE_PLAYBACK_MS_PER_CHAR: "0",
      DANACO_NEXUS_PULSE_WS_MAX_PAYLOAD_BYTES: "1",
      DANACO_NEXUS_PULSE_MAX_INSTRUCTION_LENGTH: "0",
    }).map((problem) => problem.split(":")[0]);
    expect(names).toHaveLength(8);
  });

  it("stare nazwy zmiennych NEXUS_PULSE_* nie są czytane", () => {
    expect(() =>
      loadConfiguration({ NEXUS_PULSE_API_PORT: "9080", NEXUS_PULSE_ACCOUNTS_URL: "http://127.0.0.1:9081" }),
    ).toThrow(/DANACO_NEXUS_PULSE_API_PORT: brak wymaganej zmiennej/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
