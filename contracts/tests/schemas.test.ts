// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           contracts/tests/schemas.test.ts
// Responsibility:   Runtime and type checks of the contract: version format and major, voice fragment and played message shapes.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { describe, expect, expectTypeOf, it } from "vitest";
import { CONTRACT_VERSION } from "../schemas/index.js";
import type { VoiceFragment, ClientMessage, ServerMessage, ClientConfig } from "../schemas/index.js";

describe("kontrakt", () => {
  it("ma wersję w formacie semver", () => {
    expect(CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("wersja major to 3 (nazwy angielskie, zakres wyłącznie głosowy)", () => {
    const [major] = CONTRACT_VERSION.split(".").map(Number);
    expect(major).toBe(3);
  });

  it("voice.fragment serwera niesie samo audio zdania", () => {
    const m: ServerMessage = {
      type: "voice.fragment",
      id: "a",
      seq: 1,
      ts: 0,
      data: { audio: "T2dnUw==", sampleRate: 24000 },
    };
    expect(m.type === "voice.fragment" && m.data.audio).toBe("T2dnUw==");
    expectTypeOf<Extract<ServerMessage, { type: "voice.fragment" }>["data"]>().toEqualTypeOf<VoiceFragment>();
  });

  it("klient zgłasza koniec odtwarzania mowy komunikatem voice.played", () => {
    const m: ClientMessage = { type: "voice.played", id: "b", seq: 2, ts: 0, data: {} };
    expect(m.type).toBe("voice.played");
    expectTypeOf<Extract<ClientMessage, { type: "voice.played" }>["data"]>().toEqualTypeOf<Record<string, never>>();
  });

  it("konfiguracja klienta mówi, czy synteza mowy jest dostępna", () => {
    expectTypeOf<ClientConfig["tts"]["available"]>().toEqualTypeOf<boolean>();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
