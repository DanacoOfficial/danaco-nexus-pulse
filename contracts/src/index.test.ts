import { describe, expect, expectTypeOf, it } from "vitest";
import { CONTRACT_VERSION } from "./index.js";
import type { FragmentGlosu, KomunikatKlienta, KomunikatSerwera, KonfiguracjaKlienta } from "./index.js";

describe("kontrakt", () => {
  it("ma wersję w formacie semver", () => {
    expect(CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("wersja major to 2 (zakres wyłącznie głosowy)", () => {
    const [major] = CONTRACT_VERSION.split(".").map(Number);
    expect(major).toBe(2);
  });

  it("glos.fragment serwera niesie samo audio zdania", () => {
    const m: KomunikatSerwera = {
      typ: "glos.fragment",
      id: "a",
      seq: 1,
      ts: 0,
      dane: { audio: "T2dnUw==", probkowanie: 24000 },
    };
    expect(m.typ === "glos.fragment" && m.dane.audio).toBe("T2dnUw==");
    expectTypeOf<Extract<KomunikatSerwera, { typ: "glos.fragment" }>["dane"]>().toEqualTypeOf<FragmentGlosu>();
  });

  it("klient zgłasza koniec odtwarzania mowy komunikatem glos.odtworzono", () => {
    const m: KomunikatKlienta = { typ: "glos.odtworzono", id: "b", seq: 2, ts: 0, dane: {} };
    expect(m.typ).toBe("glos.odtworzono");
    expectTypeOf<Extract<KomunikatKlienta, { typ: "glos.odtworzono" }>["dane"]>().toEqualTypeOf<
      Record<string, never>
    >();
  });

  it("konfiguracja klienta mówi, czy synteza mowy jest dostępna", () => {
    expectTypeOf<KonfiguracjaKlienta["tts"]["dostepny"]>().toEqualTypeOf<boolean>();
  });
});
