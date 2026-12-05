// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/tests/recorder.test.ts
// Responsibility:   Tests the conversation recorder against a fake accounts service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it, vi } from "vitest";
import { ConversationRecorder } from "../src/recorder.js";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function createFetch(responses: Record<string, { status: number; json?: unknown }>): {
  fetchImpl: typeof fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    calls.push({
      url,
      method,
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const key = `${method} ${new URL(url).pathname}`;
    const match = Object.entries(responses).find(([pattern]) => new RegExp(`^${pattern}$`).test(key));
    const response = match?.[1] ?? { status: 404 };
    return new Response(JSON.stringify(response.json ?? {}), {
      status: response.status,
      headers: { "content-type": "application/json" },
    });
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

const CONVERSATION = "123e4567-e89b-12d3-a456-426614174000";

describe("ConversationRecorder", () => {
  it("is inactive without a session cookie", async () => {
    const { fetchImpl, calls } = createFetch({});
    const recorder = new ConversationRecorder({ cookie: undefined, fetchImpl, baseUrl: "http://accounts" });
    expect(recorder.active).toBe(false);
    expect(await recorder.ensure("text")).toBeNull();
    expect(await recorder.record("user", "hej")).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("creates the conversation once and records messages with the cookie", async () => {
    const { fetchImpl, calls } = createFetch({
      "POST /api/auth/conversations": { status: 201, json: { conversation: { id: CONVERSATION } } },
      [`POST /api/auth/conversations/${CONVERSATION}/messages`]: { status: 201, json: { message: {} } },
    });
    const recorder = new ConversationRecorder({
      cookie: "nexus_pulse_session=abc",
      fetchImpl,
      baseUrl: "http://accounts/",
    });
    const [first, second] = await Promise.all([recorder.ensure("voice"), recorder.ensure("voice")]);
    expect(first).toBe(CONVERSATION);
    expect(second).toBe(CONVERSATION);
    expect(calls.filter((c) => c.method === "POST" && c.url.endsWith("/api/auth/conversations"))).toHaveLength(1);
    expect(await recorder.record("user", "Cześć", undefined)).toBe(true);
    const messageCall = calls.find((c) => c.url.endsWith("/messages"));
    expect(messageCall?.headers.cookie).toBe("nexus_pulse_session=abc");
    expect(messageCall?.body).toMatchObject({ role: "user", text: "Cześć" });
    expect(calls[0]?.body).toEqual({ mode: "voice" });
  });

  it("does not record empty text or when disabled", async () => {
    const { fetchImpl, calls } = createFetch({
      "POST /api/auth/conversations": { status: 201, json: { conversation: { id: CONVERSATION } } },
    });
    const recorder = new ConversationRecorder({ cookie: "c=1", fetchImpl });
    await recorder.ensure("text");
    expect(await recorder.record("assistant", "   ")).toBe(false);
    recorder.setEnabled(false);
    expect(recorder.active).toBe(false);
    expect(await recorder.record("assistant", "text")).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("survives network errors without throwing", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    const recorder = new ConversationRecorder({ cookie: "c=1", fetchImpl });
    expect(await recorder.ensure("text")).toBeNull();
    expect(await recorder.resume(CONVERSATION)).toBeNull();
  });

  it("resumes a stored conversation and returns the last messages", async () => {
    const messages = Array.from({ length: 30 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      text: `m${i}`,
    }));
    const { fetchImpl } = createFetch({
      [`GET /api/auth/conversations/${CONVERSATION}`]: { status: 200, json: { conversation: { messages } } },
    });
    const recorder = new ConversationRecorder({ cookie: "c=1", fetchImpl });
    const stored = await recorder.resume(CONVERSATION, 10);
    expect(stored).toHaveLength(10);
    expect(stored?.[0]?.text).toBe("m20");
    expect(recorder.currentId).toBe(CONVERSATION);
  });

  it("returns null when the conversation is not found", async () => {
    const { fetchImpl } = createFetch({});
    const recorder = new ConversationRecorder({ cookie: "c=1", fetchImpl });
    expect(await recorder.resume(CONVERSATION)).toBeNull();
    expect(recorder.currentId).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
