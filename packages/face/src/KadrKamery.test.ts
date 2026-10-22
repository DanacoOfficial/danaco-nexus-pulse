import { describe, expect, it } from "vitest";
import { obliczKadr } from "./KadrKamery";
import type { GeometriaGlowy } from "./sygnaly";

const glowa: GeometriaGlowy = { oczy: [0, 0.25, 0.6], gora: 1.03, dol: -0.47, szerokosc: 1.16 };
const udzialy = (aspekt: number) => {
  const k = obliczKadr(glowa, aspekt);
  const gora = k.srodekY + k.wysokosc / 2;
  return { glowa: (glowa.gora - glowa.dol) / k.wysokosc, oczyOdGory: (gora - glowa.oczy[1]) / k.wysokosc, zapasGora: gora - glowa.gora, k };
};

describe("kadr kamery", () => {
  it("ekran poziomy 1280×800: głowa ok. 55% wysokości, oczy w górnej trzeciej, czubek w kadrze", () => {
    const u = udzialy(1280 / 800);
    expect(u.glowa).toBeCloseTo(0.55, 2);
    expect(u.oczyOdGory).toBeLessThanOrEqual(0.34);
    expect(u.zapasGora).toBeGreaterThan(0);
  });

  it("telefon 390×844: cała głowa mieści się w szerokości i wysokości", () => {
    const aspekt = 390 / 844;
    const u = udzialy(aspekt);
    expect(glowa.szerokosc / (u.k.wysokosc * aspekt)).toBeLessThanOrEqual(0.83);
    expect(u.glowa).toBeGreaterThan(0.4);
    expect(u.zapasGora).toBeGreaterThan(0);
    expect(glowa.dol).toBeGreaterThan(u.k.srodekY - u.k.wysokosc / 2);
  });
});
