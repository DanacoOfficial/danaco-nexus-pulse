// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/tests/validation.test.ts
// Responsibility:   Tests input cleaning, paging and source filtering.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import {
  MAX_MESSAGE_LENGTH,
  MAX_PAGE_SIZE,
  MAX_TITLE_LENGTH,
  cleanMessageText,
  cleanName,
  cleanSearch,
  cleanSources,
  cleanTitle,
  isMessageRole,
  isRating,
  isUuid,
  likePattern,
  parsePage,
  titleFromMessage,
} from "../src/validation.js";

describe("isUuid", () => {
  it("accepts valid and rejects invalid identifiers", () => {
    expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
    expect(isUuid("123e4567-e89b-12d3-a456-42661417400")).toBe(false);
    expect(isUuid("'; drop table konta; --")).toBe(false);
    expect(isUuid(5)).toBe(false);
  });
});

describe("parsePage", () => {
  it("uses defaults for missing or invalid values", () => {
    expect(parsePage(undefined)).toEqual({ limit: 30, offset: 0 });
    expect(parsePage({ limit: "abc", offset: "x" })).toEqual({ limit: 30, offset: 0 });
  });

  it("clamps limit and offset", () => {
    expect(parsePage({ limit: "1000" }).limit).toBe(MAX_PAGE_SIZE);
    expect(parsePage({ limit: "0" }).limit).toBe(1);
    expect(parsePage({ offset: "-5" }).offset).toBe(0);
    expect(parsePage({ limit: "10", offset: "20" })).toEqual({ limit: 10, offset: 20 });
  });
});

describe("titles", () => {
  it("cleans whitespace and control characters", () => {
    expect(cleanTitle("  Moja\u0000   rozmowa \n ")).toBe("Moja rozmowa");
  });

  it("falls back for empty or non-string input", () => {
    expect(cleanTitle("   ")).toBe("Nowa rozmowa");
    expect(cleanTitle(12, "Domyślny")).toBe("Domyślny");
  });

  it("limits length", () => {
    expect(cleanTitle("x".repeat(500))).toHaveLength(MAX_TITLE_LENGTH);
  });

  it("derives a title from the first sentence", () => {
    expect(titleFromMessage("Jaka jest stolica Francji? Chciałbym wiedzieć więcej.")).toBe(
      "Jaka jest stolica Francji?",
    );
    expect(titleFromMessage("   ")).toBe("Nowa rozmowa");
  });

  it("shortens long first sentences with an ellipsis", () => {
    const title = titleFromMessage("a".repeat(200));
    expect(title.length).toBeLessThanOrEqual(58);
    expect(title.endsWith("…")).toBe(true);
  });

  it("removes trailing punctuation", () => {
    expect(titleFromMessage("Powiedz mi coś miłego,")).toBe("Powiedz mi coś miłego");
  });
});

describe("message and search cleaning", () => {
  it("limits message length and trims", () => {
    expect(cleanMessageText("  hej  ")).toBe("hej");
    expect(cleanMessageText("x".repeat(MAX_MESSAGE_LENGTH + 10))).toHaveLength(MAX_MESSAGE_LENGTH);
    expect(cleanMessageText(null)).toBe("");
  });

  it("normalizes search queries", () => {
    expect(cleanSearch("  zażółć   gęślą ")).toBe("zażółć gęślą");
    expect(cleanSearch("x".repeat(300))).toHaveLength(80);
  });

  it("escapes LIKE wildcards", () => {
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });

  it("cleans names", () => {
    expect(cleanName("  Jan   Kowalski ")).toBe("Jan Kowalski");
    expect(cleanName("x".repeat(100))).toHaveLength(60);
  });
});

describe("cleanSources", () => {
  it("keeps only http(s) sources and limits the list", () => {
    const input = [
      { title: "OK", url: "https://example.com/a" },
      { title: "JS", url: "javascript:alert(1)" },
      { title: "File", url: "file:///etc/passwd" },
      { title: "Spaces", url: "https://example.com/a b" },
      null,
      "text",
    ];
    expect(cleanSources(input)).toEqual([{ title: "OK", url: "https://example.com/a" }]);
    const many = Array.from({ length: 20 }, (_, i) => ({ title: `t${i}`, url: `https://e.pl/${i}` }));
    expect(cleanSources(many)).toHaveLength(8);
    expect(cleanSources("nope")).toEqual([]);
  });

  it("keeps snippets and trims titles", () => {
    const [source] = cleanSources([{ title: "  T  ", url: "http://e.pl", snippet: "  fragment " }]);
    expect(source).toEqual({ title: "T", url: "http://e.pl", snippet: "fragment" });
  });
});

describe("type guards", () => {
  it("recognizes message roles and ratings", () => {
    expect(isMessageRole("user")).toBe(true);
    expect(isMessageRole("system")).toBe(false);
    expect(isRating(1)).toBe(true);
    expect(isRating(-1)).toBe(true);
    expect(isRating(2)).toBe(false);
    expect(isRating("1")).toBe(false);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
