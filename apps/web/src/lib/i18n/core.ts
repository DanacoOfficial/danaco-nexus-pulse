// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/src/lib/i18n/core.ts
// Responsibility:   Translation core: language detection, message lookup with parameters, plural forms and locale mapping.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { en } from "./en";
import { pl, type MessageKey } from "./pl";

export type Language = "pl" | "en";
export type { MessageKey };

export const LANGUAGES: readonly Language[] = ["pl", "en"];

const DICTIONARIES: Record<Language, Record<MessageKey, string>> = { pl, en };

export type Params = Record<string, string | number>;

export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function translate(language: Language, key: MessageKey, params?: Params): string {
  const text = DICTIONARIES[language][key] ?? pl[key] ?? key;
  return interpolate(text, params);
}

export type PluralForm = "one" | "few" | "many" | "other";

/** Reguły liczby mnogiej: polska (1 / 2–4 poza 12–14 / reszta) i angielska (1 / reszta). */
export function pluralForm(language: Language, count: number): PluralForm {
  const abs = Math.abs(Math.trunc(count));
  if (language === "en") return abs === 1 ? "one" : "other";
  if (abs === 1) return "one";
  const lastDigit = abs % 10;
  const lastTwo = abs % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && !(lastTwo >= 12 && lastTwo <= 14)) return "few";
  return "many";
}

export function messageCountLabel(language: Language, count: number): string {
  const form = pluralForm(language, count);
  if (form === "one") return translate(language, "conversations.messages.one");
  return translate(language, "conversations.messages.few", { count });
}

export function isLanguage(value: unknown): value is Language {
  return value === "pl" || value === "en";
}

/** Język z nagłówka/przeglądarki (`pl-PL`, `en-US`…); nieznane daje polski. */
export function detectLanguage(candidates: readonly string[] | undefined): Language {
  for (const candidate of candidates ?? []) {
    const base = candidate.toLowerCase().split("-")[0];
    if (isLanguage(base)) return base;
  }
  return "pl";
}

export function missingKeys(language: Language): MessageKey[] {
  return (Object.keys(pl) as MessageKey[]).filter((key) => !DICTIONARIES[language][key]);
}

export function localeFor(language: Language): string {
  return language === "en" ? "en-GB" : "pl-PL";
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
