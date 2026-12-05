// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/settings.ts
// Responsibility:   User settings schema, defaults and sanitizing of client input into a complete valid settings object.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { config } from "./config.js";

// Moduł services/accounts obsługuje ustawienia konta: schemat, wartości domyślne i oczyszczanie danych od klienta (czysta logika, testowana jednostkowo).

export type Theme = "dark" | "light" | "system";
export type Language = "pl" | "en";
export type SpeechRate = "slow" | "normal" | "fast";
export type ConversationMode = "voice" | "text";

export interface UserSettings {
  language: Language;
  theme: Theme;
  speechRate: SpeechRate;
  defaultMode: ConversationMode;
  webSearch: boolean;
  saveHistory: boolean;
  introAnimation: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  highContrast: boolean;
  autoPlayVoice: boolean;
  showSources: boolean;
  showTranscript: boolean;
  keyboardShortcuts: boolean;
  /** Dłuższy czas ciszy przed zakończeniem wypowiedzi użytkownika (ms). */
  silenceMs: number;
  /** Zawiera własną instrukcję dla asystenta (do MAX_INSTRUCTION_LENGTH znaków). */
  customInstruction: string;
  /** Oznacza zakończenie onboardingu (nie pokazuj ponownie). */
  onboardingDone: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  language: "pl",
  theme: "dark",
  speechRate: "normal",
  defaultMode: "voice",
  webSearch: true,
  saveHistory: true,
  introAnimation: true,
  reducedMotion: false,
  largeText: false,
  highContrast: false,
  autoPlayVoice: true,
  showSources: true,
  showTranscript: true,
  keyboardShortcuts: true,
  silenceMs: config.silence.defaultMs,
  customInstruction: "",
  onboardingDone: false,
};

const THEMES: readonly Theme[] = ["dark", "light", "system"];
const LANGUAGES: readonly Language[] = ["pl", "en"];
const RATES: readonly SpeechRate[] = ["slow", "normal", "fast"];
const MODES: readonly ConversationMode[] = ["voice", "text"];

const BOOLEAN_KEYS = [
  "webSearch",
  "saveHistory",
  "introAnimation",
  "reducedMotion",
  "largeText",
  "highContrast",
  "autoPlayVoice",
  "showSources",
  "showTranscript",
  "keyboardShortcuts",
  "onboardingDone",
] as const satisfies readonly (keyof UserSettings)[];

export const MAX_INSTRUCTION_LENGTH = config.limits.maxInstructionLength;
export const MIN_SILENCE_MS = config.silence.minMs;
export const MAX_SILENCE_MS = config.silence.maxMs;

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Usuwa znaki sterujące (poza nową linią i tabulacją) i przycina tekst instrukcji. */
export function cleanInstruction(value: unknown): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const withoutControl = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return withoutControl.trim().slice(0, MAX_INSTRUCTION_LENGTH);
}

/** Buduje pełny obiekt ustawień z dowolnych danych (nieznane pola odrzuca, brakujące uzupełnia z `base`). */
export function normalizeSettings(input: unknown, base: UserSettings = DEFAULT_SETTINGS): UserSettings {
  const source = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const result: UserSettings = { ...base };
  result.language = pick(source.language, LANGUAGES, base.language);
  result.theme = pick(source.theme, THEMES, base.theme);
  result.speechRate = pick(source.speechRate, RATES, base.speechRate);
  result.defaultMode = pick(source.defaultMode, MODES, base.defaultMode);
  for (const key of BOOLEAN_KEYS) {
    const value = source[key];
    if (typeof value === "boolean") result[key] = value;
  }
  if (typeof source.silenceMs === "number" && Number.isFinite(source.silenceMs)) {
    result.silenceMs = Math.min(MAX_SILENCE_MS, Math.max(MIN_SILENCE_MS, Math.round(source.silenceMs)));
  }
  if ("customInstruction" in source) result.customInstruction = cleanInstruction(source.customInstruction);
  return result;
}

/** Częściowa aktualizacja: nadpisuje tylko pola obecne w `patch`. */
export function applySettingsPatch(current: UserSettings, patch: unknown): UserSettings {
  return normalizeSettings(patch, current);
}

/** Zwraca listę pól różniących się między dwoma zestawami (do dziennika zdarzeń; bez wartości instrukcji). */
export function changedSettingKeys(before: UserSettings, after: UserSettings): string[] {
  return (Object.keys(after) as (keyof UserSettings)[]).filter((key) => before[key] !== after[key]).map(String);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
