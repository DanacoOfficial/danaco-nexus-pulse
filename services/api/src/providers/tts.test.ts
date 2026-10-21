import { describe, expect, it } from "vitest";
import { naJednostkiMowy } from "./tts.js";

describe("podział odpowiedzi na jednostki mowy", () => {
  it("dzieli po znakach końca zdania i nowych wierszach", () => {
    expect(naJednostkiMowy("Cześć. Jak mogę pomóc? Powiedz mi!\nSłucham…")).toEqual([
      "Cześć.",
      "Jak mogę pomóc?",
      "Powiedz mi!",
      "Słucham…",
    ]);
  });

  it("pomija puste fragmenty", () => {
    expect(naJednostkiMowy("  \n\n  ")).toEqual([]);
  });
});
