// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/tests/lib.test.ts
// Responsibility:   Tests pure web library functions: API client, formatting, i18n, Markdown parsing and shortcut matching.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, request } from "../src/lib/api";
import { clamp, describeUserAgent, fillDays, formatRelative, initials, truncate } from "../src/lib/format";
import {
  detectLanguage,
  interpolate,
  messageCountLabel,
  missingKeys,
  pluralForm,
  translate,
} from "../src/lib/i18n/core";
import { isSafeUrl, parseInline, parseMarkdown, stripMarkdown } from "../src/lib/markdown";
import { SHORTCUTS, ShortcutMatcher } from "../src/lib/shortcuts";

describe("i18n", () => {
  it("has the same keys in every language", () => {
    expect(missingKeys("en")).toEqual([]);
    expect(missingKeys("pl")).toEqual([]);
  });

  it("interpolates parameters and keeps unknown placeholders", () => {
    expect(interpolate("Cześć, {name}!", { name: "Ala" })).toBe("Cześć, Ala!");
    expect(interpolate("{a} i {b}", { a: 1 })).toBe("1 i {b}");
    expect(interpolate("bez parametrów")).toBe("bez parametrów");
  });

  it("translates with parameters in both languages", () => {
    expect(translate("pl", "account.hello", { name: "Jan" })).toBe("Cześć, Jan");
    expect(translate("en", "account.hello", { name: "Jan" })).toBe("Hi, Jan");
  });

  it("selects Polish plural forms", () => {
    expect(pluralForm("pl", 1)).toBe("one");
    expect(pluralForm("pl", 2)).toBe("few");
    expect(pluralForm("pl", 4)).toBe("few");
    expect(pluralForm("pl", 5)).toBe("many");
    expect(pluralForm("pl", 12)).toBe("many");
    expect(pluralForm("pl", 14)).toBe("many");
    expect(pluralForm("pl", 22)).toBe("few");
    expect(pluralForm("pl", 0)).toBe("many");
  });

  it("selects English plural forms and builds message labels", () => {
    expect(pluralForm("en", 1)).toBe("one");
    expect(pluralForm("en", 2)).toBe("other");
    expect(messageCountLabel("pl", 1)).toBe("1 wiadomość");
    expect(messageCountLabel("pl", 7)).toBe("7 wiadomości");
    expect(messageCountLabel("en", 1)).toBe("1 message");
    expect(messageCountLabel("en", 3)).toBe("3 messages");
  });

  it("detects the language from browser preferences", () => {
    expect(detectLanguage(["en-US", "pl"])).toBe("en");
    expect(detectLanguage(["de-DE", "pl-PL"])).toBe("pl");
    expect(detectLanguage(["de"])).toBe("pl");
    expect(detectLanguage(undefined)).toBe("pl");
  });
});

describe("format", () => {
  const now = Date.parse("2026-10-22T12:00:00Z");

  it("formats relative time", () => {
    expect(formatRelative("2026-10-22T11:00:00Z", "pl", now)).toBe("1 godzinę temu");
    expect(formatRelative("2026-10-22T09:00:00Z", "en", now)).toBe("3 hours ago");
    expect(formatRelative("2026-10-22T11:59:40Z", "en", now)).toBe("now");
    expect(formatRelative("nonsense", "pl", now)).toBe("");
  });

  it("truncates on word boundaries", () => {
    expect(truncate("krótki tekst", 50)).toBe("krótki tekst");
    expect(truncate("to jest bardzo długi tekst który trzeba skrócić", 20)).toBe("to jest bardzo…");
    expect(truncate("a".repeat(100), 10)).toBe(`${"a".repeat(9)}…`);
  });

  it("fills missing days with zeros", () => {
    const filled = fillDays([{ day: "2026-10-21", value: 5 }], 3, "2026-10-22");
    expect(filled).toEqual([
      { day: "2026-10-20", value: 0 },
      { day: "2026-10-21", value: 5 },
      { day: "2026-10-22", value: 0 },
    ]);
  });

  it("describes user agents", () => {
    expect(describeUserAgent("Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/120 Safari/537")).toBe(
      "Chrome · Windows",
    );
    expect(describeUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17) Safari/604")).toBe("Safari · iOS");
    expect(describeUserAgent("")).toBe("");
  });

  it("clamps numbers and builds initials", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(initials("Jan Kowalski")).toBe("JK");
    expect(initials("Ala")).toBe("A");
    expect(initials("  ")).toBe("?");
  });
});

describe("markdown", () => {
  it("parses paragraphs, headings and lists", () => {
    const blocks = parseMarkdown("# Tytuł\n\nPierwszy akapit\ndruga linia\n\n- a\n- b\n\n1. x\n2. y");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "list", "list"]);
    expect(blocks[2]).toMatchObject({ type: "list", ordered: false });
    expect(blocks[3]).toMatchObject({ type: "list", ordered: true });
    expect(blocks[1]).toMatchObject({
      type: "paragraph",
      children: [{ type: "text" }, { type: "break" }, { type: "text" }],
    });
  });

  it("parses code fences without interpreting their content", () => {
    const blocks = parseMarkdown("```ts\nconst a = **1**;\n```");
    expect(blocks).toEqual([{ type: "code", language: "ts", text: "const a = **1**;" }]);
  });

  it("parses inline emphasis, code and links", () => {
    const nodes = parseInline("To **ważne** i *kursywa* oraz `kod` i [link](https://example.com).");
    const types = nodes.map((n) => n.type);
    expect(types).toContain("strong");
    expect(types).toContain("em");
    expect(types).toContain("code");
    expect(nodes.find((n) => n.type === "link")).toMatchObject({ href: "https://example.com" });
  });

  it("never produces links for unsafe protocols", () => {
    const nodes = parseInline("[x](javascript:alert(1)) oraz <script>alert(1)</script>");
    expect(nodes.some((n) => n.type === "link")).toBe(false);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("https://example.com/a?b=c")).toBe(true);
    expect(isSafeUrl("ftp://example.com")).toBe(false);
  });

  it("turns bare URLs into links without trailing punctuation", () => {
    const nodes = parseInline("Zobacz https://example.com/x.");
    expect(nodes.find((n) => n.type === "link")).toMatchObject({ href: "https://example.com/x" });
  });

  it("strips markdown for previews", () => {
    expect(stripMarkdown("# Nagłówek\n\n**Pogrubione** i `kod` oraz [link](https://e.pl)\n- punkt")).toBe(
      "Nagłówek Pogrubione i kod oraz link punkt",
    );
  });
});

describe("shortcuts", () => {
  const key = (k: string, extra: Partial<Parameters<ShortcutMatcher["match"]>[0]> = {}) => ({
    key: k,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...extra,
  });

  it("lists every shortcut with a label", () => {
    expect(SHORTCUTS.length).toBeGreaterThanOrEqual(7);
    for (const shortcut of SHORTCUTS) expect(translate("pl", shortcut.label)).not.toBe(shortcut.label);
  });

  it("matches single keys", () => {
    const matcher = new ShortcutMatcher();
    expect(matcher.match(key("/"))).toBe("focus-input");
    expect(matcher.match(key("n"))).toBe("new-conversation");
    expect(matcher.match(key("?", { shiftKey: true }))).toBe("show-help");
    expect(matcher.match(key("x"))).toBeNull();
  });

  it("ignores keys typed in inputs and with modifiers, but not Escape", () => {
    const matcher = new ShortcutMatcher();
    expect(matcher.match(key("n", { target: { tagName: "INPUT" } }))).toBeNull();
    expect(matcher.match(key("n", { ctrlKey: true }))).toBeNull();
    expect(matcher.match(key("Escape", { target: { tagName: "TEXTAREA" } }))).toBe("escape");
  });

  it("matches the G sequences within the time limit", () => {
    let now = 0;
    const matcher = new ShortcutMatcher(() => now, 500);
    expect(matcher.match(key("g"))).toBeNull();
    now = 300;
    expect(matcher.match(key("h"))).toBe("open-history");
    now = 1000;
    expect(matcher.match(key("g"))).toBeNull();
    now = 1700;
    expect(matcher.match(key("s"))).toBeNull();
    now = 2000;
    expect(matcher.match(key("g"))).toBeNull();
    now = 2100;
    expect(matcher.match(key("s"))).toBe("open-settings");
  });
});

describe("api client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubFetch(status: number, body: unknown, headers: Record<string, string> = {}): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("returns parsed JSON for successful responses and sends credentials", async () => {
    const fetchMock = stubFetch(200, { ok: true });
    await expect(request("GET", "/api/auth/me")).resolves.toEqual({ ok: true });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ credentials: "include", method: "GET" });
  });

  it("maps error responses to ApiError with code and retry time", async () => {
    stubFetch(429, { error: "too_many_attempts" }, { "retry-after": "30" });
    const error = await request("POST", "/api/auth/login", { body: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: "too_many_attempts", retryAfterSeconds: 30, isRateLimited: true });
  });

  it("flags unauthorized responses", async () => {
    stubFetch(401, { error: "unauthenticated" });
    const error = (await api.me().catch((e: unknown) => e)) as ApiError;
    expect(error.isUnauthorized).toBe(true);
  });

  it("maps network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("failed");
      }),
    );
    const error = (await request("GET", "/x").catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 0, code: "network_error" });
  });

  it("builds query strings without empty values and encodes JSON bodies", async () => {
    const fetchMock = stubFetch(200, { items: [], total: 0 });
    await api.listConversations({ q: "pogoda w Łodzi", archived: false, limit: 10 });
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain("q=pogoda+w+%C5%81odzi");
    expect(url).toContain("archived=false");
    expect(url).not.toContain("offset");
    await api.updateConversation("id", { title: "Nowy", pinned: true });
    const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ title: "Nowy", pinned: true });
    expect((init.headers as Record<string, string>)["content-type"]).toBe("application/json");
  });

  it("builds export URLs", () => {
    expect(api.exportUrl("abc", "markdown")).toBe("/api/auth/conversations/abc/export?format=markdown");
    expect(api.exportAllUrl()).toBe("/api/auth/export");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
