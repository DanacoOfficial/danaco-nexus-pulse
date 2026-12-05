// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/security.ts
// Responsibility:   Password strength rules, address masking and the sliding-window rate limiter; pure logic returning verdicts and counters.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { config } from "./config.js";

// Moduł services/accounts obsługuje bezpieczeństwo: ocenę siły hasła, ograniczanie liczby prób (okno przesuwne w pamięci), maskowanie adresów e-mail i IP.

export interface PasswordReport {
  ok: boolean;
  score: number;
  problems: PasswordProblem[];
}

export type PasswordProblem = "too_short" | "too_common" | "no_variety" | "contains_email" | "too_long";

export const MIN_PASSWORD_LENGTH = config.limits.passwordMinLength;
export const MAX_PASSWORD_LENGTH = config.limits.passwordMaxLength;

const COMMON_PASSWORDS = new Set([
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "qwertyui",
  "qwerty123",
  "11111111",
  "abcd1234",
  "iloveyou",
  "admin123",
  "zaq12wsx",
  "haslo123",
  "haslo1234",
  "polska123",
  "nexuspulse",
  "letmein123",
]);

/** Ocenia hasło według długości, różnorodności znaków, popularnych haseł i zawierania części adresu e-mail. Wynik mieści się w zakresie 0–4. */
export function checkPassword(password: string, email = ""): PasswordReport {
  const problems: PasswordProblem[] = [];
  if (password.length < MIN_PASSWORD_LENGTH) problems.push("too_short");
  if (password.length > MAX_PASSWORD_LENGTH) problems.push("too_long");
  if (COMMON_PASSWORDS.has(password.toLowerCase())) problems.push("too_common");
  const classes = [
    /[a-ząćęłńóśźż]/.test(password),
    /[A-ZĄĆĘŁŃÓŚŹŻ]/.test(password),
    /\d/.test(password),
    /[^\p{L}\d]/u.test(password),
  ].filter(Boolean).length;
  if (classes < 2) problems.push("no_variety");
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= 4 && password.toLowerCase().includes(local)) problems.push("contains_email");
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 12) score += 1;
  if (classes >= 3) score += 1;
  if (password.length >= 16 && classes >= 2) score += 1;
  if (problems.includes("too_common") || problems.includes("contains_email")) score = Math.min(score, 1);
  return { ok: problems.length === 0, score, problems };
}

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const head = local.slice(0, Math.min(2, local.length));
  return `${head}${"*".repeat(Math.max(1, local.length - head.length))}@${domain}`;
}

export function maskIp(ip: string | undefined): string {
  if (!ip) return "";
  if (ip.includes(":")) return ip.split(":").slice(0, 3).join(":") + ":*";
  const parts = ip.split(".");
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

/** Okno przesuwne dopuszcza nie więcej niż `limit` zdarzeń na klucz w oknie `windowMs`. Czas jest wstrzykiwany do testów. */
export class SlidingWindowLimiter {
  private readonly events = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Sprawdza i zapisuje próbę. */
  hit(key: string): RateLimitDecision {
    const current = this.now();
    const fresh = (this.events.get(key) ?? []).filter((t) => current - t < this.windowMs);
    if (fresh.length >= this.limit) {
      this.events.set(key, fresh);
      const oldest = fresh[0] ?? current;
      return { allowed: false, remaining: 0, retryAfterMs: Math.max(0, this.windowMs - (current - oldest)) };
    }
    fresh.push(current);
    this.events.set(key, fresh);
    return { allowed: true, remaining: this.limit - fresh.length, retryAfterMs: 0 };
  }

  /** Czyści zapis klucza, na przykład po udanym logowaniu. */
  reset(key: string): void {
    this.events.delete(key);
  }

  /** Usuwa wygasłe wpisy (wywoływane okresowo, żeby mapa nie rosła). */
  sweep(): number {
    const current = this.now();
    let removed = 0;
    for (const [key, list] of this.events) {
      const fresh = list.filter((t) => current - t < this.windowMs);
      if (fresh.length === 0) {
        this.events.delete(key);
        removed += 1;
      } else if (fresh.length !== list.length) {
        this.events.set(key, fresh);
      }
    }
    return removed;
  }

  get size(): number {
    return this.events.size;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
