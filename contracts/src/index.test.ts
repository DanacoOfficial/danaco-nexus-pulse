import { describe, expect, it } from "vitest";
import { CONTRACT_VERSION } from "./index.js";

describe("kontrakt", () => {
  it("ma wersję w formacie semver", () => {
    expect(CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
