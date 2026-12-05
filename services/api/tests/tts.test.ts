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
