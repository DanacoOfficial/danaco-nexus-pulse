import { describe, expect, it } from "vitest";
import { bandsFromSpectrum } from "./index.js";

describe("pasma widma", () => {
  it("zwraca ciszę dla pustego widma", () => {
    const b = bandsFromSpectrum(new Uint8Array(512), 48000, 1024, 16);
    expect(b.length).toBe(16);
    expect(Math.max(...b)).toBe(0);
  });

  it("energia w jednym przedziale podnosi odpowiednie pasmo i mieści się w 0..1", () => {
    const widmo = new Uint8Array(512);
    // 1 kHz przy 48 kHz i FFT 1024: ok. 21. kosz
    for (let k = 19; k <= 23; k += 1) widmo[k] = 255;
    const b = bandsFromSpectrum(widmo, 48000, 1024, 16);
    const maks = b.indexOf(Math.max(...b));
    expect(b[maks]).toBeGreaterThan(0.5);
    expect(Math.max(...b)).toBeLessThanOrEqual(1);
    expect(maks).toBeGreaterThan(3);
    expect(maks).toBeLessThan(12);
  });
});
