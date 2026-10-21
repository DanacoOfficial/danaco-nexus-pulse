import { describe, expect, it } from "vitest";
import { rozpoznajNastroj } from "./nastroj.js";

describe("rozpoznanie nastroju", () => {
  it("alarm przy zagrożeniu", () => {
    const e = rozpoznajNastroj("Pomocy, w kuchni wybuchł pożar!", "uzytkownik");
    expect(e.nastroj).toBe("alarm");
    expect(e.intensywnosc).toBeGreaterThan(0.6);
  });
  it("radość przy podziękowaniu", () => {
    expect(rozpoznajNastroj("Super, dzięki, świetnie to zrobiłeś", "asystent").nastroj).toBe("radosc");
  });
  it("namysł przy pytaniu o przyczynę", () => {
    expect(rozpoznajNastroj("Dlaczego niebo jest niebieskie?", "uzytkownik").nastroj).toBe("namysl");
  });
  it("neutralny bez sygnału", () => {
    const e = rozpoznajNastroj("Przeczytaj mi listę zakupów", "uzytkownik");
    expect(e.nastroj).toBe("neutralny");
    expect(e.intensywnosc).toBe(0);
  });
});
