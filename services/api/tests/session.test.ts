// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/tests/session.test.ts
// Responsibility:   Tests session message handling with fake providers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as TtsModule from "../src/providers/tts.js";
import type { ClientMessage, ServerMessage } from "@nexus-pulse/contracts";

// TTS zastąpiony: każde zdanie daje „audio” i zwraca swój tekst (jak prawdziwy syntezuj)
const tts = vi.hoisted(() => ({ audio: true }));
vi.mock("../src/providers/tts.js", async (oryginal) => {
  const mod = await oryginal<typeof TtsModule>();
  return {
    ...mod,
    synthesize: vi.fn(async (text: string) =>
      tts.audio ? { audioBase64: "T2dnUw==", sampleRate: 24000, text: mod.forSpeech(text) } : null,
    ),
  };
});

const { NexusSession } = await import("../src/session.js");

function socketStub() {
  const sent: ServerMessage[] = [];
  const socket = {
    OPEN: 1,
    readyState: 1,
    send: (s: string) => sent.push(JSON.parse(s) as ServerMessage),
    emit: () => true,
  };
  return { socket, sent };
}

function envelope<T extends ClientMessage["type"]>(type: T, data: Extract<ClientMessage, { type: T }>["data"]) {
  return { type, id: "x", seq: 1, ts: 0, data } as Extract<ClientMessage, { type: T }>;
}

const states = (w: ServerMessage[]): string[] =>
  w.filter((m) => m.type === "state").map((m) => (m.type === "state" ? m.data.state : ""));

describe("sesja: stan mowy do końca odtwarzania", () => {
  beforeEach(() => {
    tts.audio = true;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("glos.fragment niesie dźwięk, a „mowa” trwa do glos.odtworzono", async () => {
    const { socket, sent } = socketStub();
    const session = new NexusSession(socket as never);
    session.start();
    const turn = session.handle(envelope("text.message", { content: "Cześć" }));
    // poczekaj, aż serwer wyśle cały tekst i dźwięk (tryb zapasowy modelu)
    await vi.waitFor(() => expect(sent.some((m) => m.type === "answer.end")).toBe(true));
    const voices = sent.filter((m) => m.type === "voice.fragment");
    expect(voices.length).toBeGreaterThan(0);
    for (const g of voices) expect(g.type === "voice.fragment" && g.data.audio.length > 0).toBe(true);
    expect(states(sent).at(-1)).toBe("speaking");

    await session.handle(envelope("voice.played", {}));
    await turn;
    expect(states(sent).at(-1)).toBe("idle");
  });

  it("bez sygnału klienta „bezczynny” przychodzi po limicie czasu", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { socket, sent } = socketStub();
    const session = new NexusSession(socket as never);
    session.start();
    const turn = session.handle(envelope("text.message", { content: "Cześć" }));
    await vi.waitFor(() => expect(sent.some((m) => m.type === "answer.end")).toBe(true));
    expect(states(sent).at(-1)).toBe("speaking");
    await vi.advanceTimersByTimeAsync(130_000);
    await turn;
    expect(states(sent).at(-1)).toBe("idle");
  });

  it("tura bez dźwięku kończy się „bezczynny” od razu po odpowiedzi", async () => {
    tts.audio = false;
    const { socket, sent } = socketStub();
    const session = new NexusSession(socket as never);
    session.start();
    await session.handle(envelope("text.message", { content: "Cześć" }));
    expect(sent.some((m) => m.type === "voice.fragment")).toBe(false);
    expect(states(sent)).not.toContain("speaking");
    expect(states(sent).at(-1)).toBe("idle");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
