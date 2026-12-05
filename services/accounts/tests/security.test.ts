// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/security.test.ts
// Responsibility:   Tests password rules, masking and the sliding-window limiter.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import { SlidingWindowLimiter, checkPassword, maskEmail, maskIp } from "../src/security.js";

describe("checkPassword", () => {
  it("rejects short passwords", () => {
    const report = checkPassword("Ab1!");
    expect(report.ok).toBe(false);
    expect(report.problems).toContain("too_short");
  });

  it("rejects common passwords", () => {
    expect(checkPassword("password1").problems).toContain("too_common");
    expect(checkPassword("12345678").ok).toBe(false);
  });

  it("requires character variety", () => {
    expect(checkPassword("aaaaaaaaaaaa").problems).toContain("no_variety");
    expect(checkPassword("abcdefgh1").problems).not.toContain("no_variety");
  });

  it("rejects passwords containing the email local part", () => {
    expect(checkPassword("jankowalski123", "jankowalski@example.pl").problems).toContain("contains_email");
    expect(checkPassword("zupelnie-inne-1", "jankowalski@example.pl").problems).not.toContain("contains_email");
  });

  it("accepts a strong password and scores it higher than a weak one", () => {
    const strong = checkPassword("Zielony-Rower-2026!x");
    const weak = checkPassword("abcdefg1");
    expect(strong.ok).toBe(true);
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.score).toBe(4);
  });

  it("rejects extremely long passwords", () => {
    expect(checkPassword("Aa1!".repeat(100)).problems).toContain("too_long");
  });

  it("treats Polish letters as letters", () => {
    expect(checkPassword("żółćGęśląJaźń").problems).not.toContain("no_variety");
  });
});

describe("maskEmail and maskIp", () => {
  it("masks the local part", () => {
    expect(maskEmail("jan.kowalski@example.pl")).toBe("ja**********@example.pl");
    expect(maskEmail("a@b.pl")).toBe("a*@b.pl");
    expect(maskEmail("bez-malpy")).toBe("***");
  });

  it("masks IPv4 and IPv6 addresses", () => {
    expect(maskIp("203.0.113.42")).toBe("203.0.*.*");
    expect(maskIp("2001:db8:85a3:0:0:8a2e:370:7334")).toBe("2001:db8:85a3:*");
    expect(maskIp(undefined)).toBe("");
  });
});

describe("SlidingWindowLimiter", () => {
  it("allows up to the limit and then blocks with retry time", () => {
    let now = 1_000;
    const limiter = new SlidingWindowLimiter(3, 10_000, () => now);
    expect(limiter.hit("k").allowed).toBe(true);
    expect(limiter.hit("k").allowed).toBe(true);
    const third = limiter.hit("k");
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);
    now += 4_000;
    const blocked = limiter.hit("k");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(6_000);
  });

  it("releases after the window passes", () => {
    let now = 0;
    const limiter = new SlidingWindowLimiter(1, 1_000, () => now);
    expect(limiter.hit("k").allowed).toBe(true);
    expect(limiter.hit("k").allowed).toBe(false);
    now = 1_001;
    expect(limiter.hit("k").allowed).toBe(true);
  });

  it("tracks keys independently and supports reset", () => {
    const limiter = new SlidingWindowLimiter(1, 60_000, () => 0);
    expect(limiter.hit("a").allowed).toBe(true);
    expect(limiter.hit("b").allowed).toBe(true);
    expect(limiter.hit("a").allowed).toBe(false);
    limiter.reset("a");
    expect(limiter.hit("a").allowed).toBe(true);
  });

  it("sweeps expired keys", () => {
    let now = 0;
    const limiter = new SlidingWindowLimiter(5, 1_000, () => now);
    limiter.hit("old");
    now = 500;
    limiter.hit("fresh");
    now = 1_200;
    expect(limiter.sweep()).toBe(1);
    expect(limiter.size).toBe(1);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
