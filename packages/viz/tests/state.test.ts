import { describe, expect, it } from "vitest";
import { stepWeights, approach, WEIGHTS_START, smoothBands, smoothLevel } from "../src/state.js";

describe("wizualizator: stan", () => {
  it("przybliża wartość do celu bez przeskoku i nie przekracza celu", () => {
    const a = approach(0, 1, 0.016, 0.2);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
    expect(approach(1, 1, 1, 0.2)).toBe(1);
  });

  it("weights stanów zbiegają do stanu docelowego, a ich suma zostaje bliska 1", () => {
    let w = WEIGHTS_START;
    for (let i = 0; i < 120; i += 1) w = stepWeights(w, "speaking", 0.016);
    expect(w.speaking).toBeGreaterThan(0.95);
    expect(w.idle).toBeLessThan(0.05);
    expect(w.idle + w.listening + w.thinking + w.speaking).toBeCloseTo(1, 1);
  });

  it("poziom narasta szybciej, niż opada", () => {
    const w1 = smoothLevel(0, 1, 0.05);
    const w2 = 1 - smoothLevel(1, 0, 0.05);
    expect(w1).toBeGreaterThan(w2);
  });

  it("wygładza bands w miejscu i ogranicza do 0..1", () => {
    const b = new Float32Array(4);
    smoothBands(b, [2, -1, 0.5, 0], 0.5);
    expect(Math.max(...b)).toBeLessThanOrEqual(1);
    expect(Math.min(...b)).toBeGreaterThanOrEqual(0);
    expect(b[0]).toBeGreaterThan(b[1]!);
  });
});
