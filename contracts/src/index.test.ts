import { describe, expect, expectTypeOf, it } from "vitest";
import { CONTRACT_VERSION } from "./index.js";
import type { FragmentGlosu, KomunikatKlienta, KomunikatSerwera, KonfiguracjaKlienta } from "./index.js";

describe("kontrakt", () => {
  it("ma wersję w formacie semver", () => {
    expect(CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("wersja 1.1 jest zgodna wstecz z 1.0 (ten sam major)", () => {
    const [major, minor] = CONTRACT_VERSION.split(".").map(Number);
    expect(major).toBe(1);
    expect(minor).toBeGreaterThanOrEqual(1);
  });

  it("glos.fragment serwera niesie tekst zdania do synchronizacji ust", () => {
    const m: KomunikatSerwera = {
      typ: "glos.fragment",
      id: "a",
      seq: 1,
      ts: 0,
      dane: { audio: "T2dnUw==", probkowanie: 24000, tekst: "Dzień dobry." },
    };
    expect(m.typ === "glos.fragment" && m.dane.tekst).toBe("Dzień dobry.");
    expectTypeOf<Extract<KomunikatSerwera, { typ: "glos.fragment" }>["dane"]>().toEqualTypeOf<FragmentGlosu>();
    // tekst opcjonalny: serwer w wersji 1.0 wysyłał sam dźwięk
    expectTypeOf<{ audio: string; probkowanie: number }>().toMatchTypeOf<FragmentGlosu>();
  });

  it("klient zgłasza koniec odtwarzania mowy komunikatem glos.odtworzono", () => {
    const m: KomunikatKlienta = { typ: "glos.odtworzono", id: "b", seq: 2, ts: 0, dane: {} };
    expect(m.typ).toBe("glos.odtworzono");
    expectTypeOf<Extract<KomunikatKlienta, { typ: "glos.odtworzono" }>["dane"]>().toEqualTypeOf<Record<string, never>>();
  });

  it("konfiguracja klienta mówi, czy synteza mowy jest dostępna", () => {
    expectTypeOf<KonfiguracjaKlienta["tts"]["dostepny"]>().toEqualTypeOf<boolean>();
  });
});
