// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/settings.test.ts
// Responsibility:   Tests settings defaults, normalization and patch application.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  MAX_INSTRUCTION_LENGTH,
  MAX_SILENCE_MS,
  MIN_SILENCE_MS,
  applySettingsPatch,
  changedSettingKeys,
  cleanInstruction,
  normalizeSettings,
} from "../src/settings.js";

describe("normalizeSettings", () => {
  it("returns defaults for non-object input", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings("x")).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(42)).toEqual(DEFAULT_SETTINGS);
  });

  it("rejects values outside allowed enumerations", () => {
    const result = normalizeSettings({ theme: "neon", language: "de", speechRate: "warp", defaultMode: "dream" });
    expect(result.theme).toBe(DEFAULT_SETTINGS.theme);
    expect(result.language).toBe(DEFAULT_SETTINGS.language);
    expect(result.speechRate).toBe(DEFAULT_SETTINGS.speechRate);
    expect(result.defaultMode).toBe(DEFAULT_SETTINGS.defaultMode);
  });

  it("accepts valid values", () => {
    const result = normalizeSettings({
      theme: "light",
      language: "en",
      speechRate: "fast",
      defaultMode: "text",
      webSearch: false,
    });
    expect(result).toMatchObject({
      theme: "light",
      language: "en",
      speechRate: "fast",
      defaultMode: "text",
      webSearch: false,
    });
  });

  it("ignores non-boolean values for toggles", () => {
    const result = normalizeSettings({ webSearch: "no", saveHistory: 0, largeText: null });
    expect(result.webSearch).toBe(true);
    expect(result.saveHistory).toBe(true);
    expect(result.largeText).toBe(false);
  });

  it("drops unknown keys", () => {
    const result = normalizeSettings({ admin: true, __proto__: { polluted: true } }) as unknown as Record<
      string,
      unknown
    >;
    expect(result.admin).toBeUndefined();
    expect(result.polluted).toBeUndefined();
  });

  it("clamps silence duration", () => {
    expect(normalizeSettings({ silenceMs: 1 }).silenceMs).toBe(MIN_SILENCE_MS);
    expect(normalizeSettings({ silenceMs: 999999 }).silenceMs).toBe(MAX_SILENCE_MS);
    expect(normalizeSettings({ silenceMs: 1234.6 }).silenceMs).toBe(1235);
    expect(normalizeSettings({ silenceMs: Number.NaN }).silenceMs).toBe(DEFAULT_SETTINGS.silenceMs);
  });
});

describe("cleanInstruction", () => {
  it("trims, strips control characters and limits length", () => {
    expect(cleanInstruction("  hello\u0000 world  ")).toBe("hello world");
    expect(cleanInstruction("a".repeat(MAX_INSTRUCTION_LENGTH + 50))).toHaveLength(MAX_INSTRUCTION_LENGTH);
    expect(cleanInstruction(42)).toBe("");
  });

  it("keeps new lines and tabs", () => {
    expect(cleanInstruction("a\nb\tc")).toBe("a\nb\tc");
  });
});

describe("applySettingsPatch", () => {
  it("overwrites only provided fields", () => {
    const base = { ...DEFAULT_SETTINGS, theme: "light" as const, webSearch: false };
    const next = applySettingsPatch(base, { language: "en" });
    expect(next.language).toBe("en");
    expect(next.theme).toBe("light");
    expect(next.webSearch).toBe(false);
  });

  it("does not mutate the input", () => {
    const base = { ...DEFAULT_SETTINGS };
    applySettingsPatch(base, { theme: "light" });
    expect(base.theme).toBe(DEFAULT_SETTINGS.theme);
  });
});

describe("changedSettingKeys", () => {
  it("lists keys that differ", () => {
    const after = { ...DEFAULT_SETTINGS, theme: "light" as const, silenceMs: 1500 };
    expect(changedSettingKeys(DEFAULT_SETTINGS, after).sort()).toEqual(["silenceMs", "theme"]);
  });

  it("returns an empty list for equal settings", () => {
    expect(changedSettingKeys(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS })).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
