// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/tests/tts.test.ts
// Responsibility:   Tests splitting of answer text into speech units.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import { toSpeechUnits } from "../src/providers/tts.js";

describe("podział odpowiedzi na jednostki mowy", () => {
  it("dzieli po znakach końca zdania i nowych wierszach", () => {
    expect(toSpeechUnits("Cześć. Jak mogę pomóc? Powiedz mi!\nSłucham…")).toEqual([
      "Cześć.",
      "Jak mogę pomóc?",
      "Powiedz mi!",
      "Słucham…",
    ]);
  });

  it("pomija puste fragmenty", () => {
    expect(toSpeechUnits("  \n\n  ")).toEqual([]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
