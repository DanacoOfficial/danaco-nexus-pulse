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
    // 1 kHz przy 48 kHz i FFT 1024: ok. 21. kosz
    for (let k = 19; k <= 23; k += 1) spectrum[k] = 255;
    const b = bandsFromSpectrum(spectrum, 48000, 1024, 16);
    const max = b.indexOf(Math.max(...b));
    expect(b[max]).toBeGreaterThan(0.5);
    expect(Math.max(...b)).toBeLessThanOrEqual(1);
    expect(max).toBeGreaterThan(3);
    expect(max).toBeLessThan(12);
  });
});
