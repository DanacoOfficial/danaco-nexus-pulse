// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/voice/tests/bands.test.ts
// Responsibility:   Tests the conversion of an FFT spectrum into logarithmic bands.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import { bandsFromSpectrum } from "../src/index.js";

describe("pasma widma", () => {
  it("zwraca ciszę dla pustego widma", () => {
    const b = bandsFromSpectrum(new Uint8Array(512), 48000, 1024, 16);
    expect(b.length).toBe(16);
    expect(Math.max(...b)).toBe(0);
  });

  it("energia w jednym przedziale podnosi odpowiednie pasmo i mieści się w 0..1", () => {
    const spectrum = new Uint8Array(512);
    // Sygnał 1 kHz przy 48 kHz i FFT 1024 trafia w kosz o numerze około 21.
    for (let k = 19; k <= 23; k += 1) spectrum[k] = 255;
    const b = bandsFromSpectrum(spectrum, 48000, 1024, 16);
    const max = b.indexOf(Math.max(...b));
    expect(b[max]).toBeGreaterThan(0.5);
    expect(Math.max(...b)).toBeLessThanOrEqual(1);
    expect(max).toBeGreaterThan(3);
    expect(max).toBeLessThan(12);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
