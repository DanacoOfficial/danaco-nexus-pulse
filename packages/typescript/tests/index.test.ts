import { afterEach, describe, expect, it } from "vitest";
import { env, flag, numberEnv, requiredEnv } from "../src/index.js";

const VARIABLE_NAME = "NEXUS_PULSE_TEST_VARIABLE";

afterEach(() => {
  delete process.env[VARIABLE_NAME];
});

describe("odczyt zmiennych środowiskowych", () => {
  it("env zwraca wartość domyślną przy braku zmiennej", () => {
    expect(env(VARIABLE_NAME, "domyślna")).toBe("domyślna");
    process.env[VARIABLE_NAME] = "x";
    expect(env(VARIABLE_NAME, "domyślna")).toBe("x");
  });

  it("flaga rozpoznaje true/1/tak i domyślną", () => {
    expect(flag(VARIABLE_NAME, true)).toBe(true);
    process.env[VARIABLE_NAME] = "false";
    expect(flag(VARIABLE_NAME, true)).toBe(false);
    process.env[VARIABLE_NAME] = "tak";
    expect(flag(VARIABLE_NAME)).toBe(true);
    process.env[VARIABLE_NAME] = "1";
    expect(flag(VARIABLE_NAME)).toBe(true);
  });

  it("liczbaEnv odrzuca wartości niebędące liczbą", () => {
    process.env[VARIABLE_NAME] = "abc";
    expect(numberEnv(VARIABLE_NAME, 7)).toBe(7);
    process.env[VARIABLE_NAME] = "42";
    expect(numberEnv(VARIABLE_NAME, 7)).toBe(42);
  });

  it("wymaganeEnv zgłasza brak zmiennej zamiast działać z wartością sztywną", () => {
    expect(() => requiredEnv(VARIABLE_NAME)).toThrow(/brak wymaganej zmiennej/);
  });
});
