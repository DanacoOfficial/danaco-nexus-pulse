// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/validation.ts
// Responsibility:   Implements validation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — walidacja danych wejściowych HTTP: identyfikatory, stronicowanie, tytuły, wyszukiwanie, treść wiadomości.

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export interface Page {
  limit: number;
  offset: number;
}

export const DEFAULT_PAGE_SIZE = 30;
export const MAX_PAGE_SIZE = 100;

function toInteger(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^-?\d{1,9}$/.test(value)) return Number(value);
  return null;
}

/** Stronicowanie z zapytania HTTP: limit 1–100 (domyślnie 30), offset ≥ 0. */
export function parsePage(query: unknown): Page {
  const source = (typeof query === "object" && query !== null ? query : {}) as Record<string, unknown>;
  const limit = toInteger(source.limit);
  const offset = toInteger(source.offset);
  return {
    limit: limit === null ? DEFAULT_PAGE_SIZE : Math.min(MAX_PAGE_SIZE, Math.max(1, limit)),
    offset: offset === null ? 0 : Math.max(0, offset),
  };
}

export const MAX_TITLE_LENGTH = 120;
export const MAX_MESSAGE_LENGTH = 8000;
export const MAX_SEARCH_LENGTH = 80;
export const MAX_COMMENT_LENGTH = 1000;
export const MAX_NAME_LENGTH = 60;

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Tytuł rozmowy: bez znaków sterujących, pojedyncze spacje, do 120 znaków; pusty zamienia się na `fallback`. */
export function cleanTitle(value: unknown, fallback = "Nowa rozmowa"): string {
  if (typeof value !== "string") return fallback;
  const text = value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_LENGTH);
  return text || fallback;
}

/** Tytuł z pierwszej wiadomości użytkownika: pierwsze zdanie albo 60 znaków, bez końcowej interpunkcji. */
export function titleFromMessage(text: string): string {
  const flat = text.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim();
  if (!flat) return "Nowa rozmowa";
  const sentence = flat.split(/(?<=[.!?…])\s/)[0] ?? flat;
  const short = sentence.length > 60 ? `${sentence.slice(0, 57).trimEnd()}…` : sentence;
  return short.replace(/[.,;:]+$/, "");
}

export function cleanMessageText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").trim().slice(0, MAX_MESSAGE_LENGTH);
}

export function cleanSearch(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_LENGTH);
}

/** Wzorzec dla `ilike`: znaki specjalne LIKE (%, _, \) poprzedzone ukośnikiem. */
export function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function cleanName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
}

export interface SourceInput {
  title: string;
  url: string;
  snippet?: string;
}

/** Źródła wiadomości: tylko adresy http(s), do 8 pozycji, tytuły do 200 znaków. */
export function cleanSources(value: unknown): SourceInput[] {
  if (!Array.isArray(value)) return [];
  const result: SourceInput[] = [];
  for (const item of value) {
    if (result.length >= 8) break;
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const url = typeof record.url === "string" ? record.url.trim() : "";
    if (!/^https?:\/\/[^\s]{1,2000}$/i.test(url)) continue;
    const title = typeof record.title === "string" ? record.title.replace(CONTROL_CHARS, "").trim().slice(0, 200) : "";
    const snippet =
      typeof record.snippet === "string" ? record.snippet.replace(CONTROL_CHARS, "").trim().slice(0, 400) : undefined;
    result.push(snippet ? { title, url, snippet } : { title, url });
  }
  return result;
}

export type MessageRole = "user" | "assistant";

export function isMessageRole(value: unknown): value is MessageRole {
  return value === "user" || value === "assistant";
}

export function isRating(value: unknown): value is -1 | 0 | 1 {
  return value === -1 || value === 0 || value === 1;
}

export function cleanComment(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS, "").trim().slice(0, MAX_COMMENT_LENGTH);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
