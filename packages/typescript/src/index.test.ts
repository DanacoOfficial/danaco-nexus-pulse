import { afterEach, describe, expect, it } from "vitest";
import { env, flaga, liczbaEnv, wymaganeEnv } from "./index.js";

const KLUCZ = "NEXUS_ZIKO_TEST_ZMIENNA";

afterEach(() => {
  delete process.env[KLUCZ];
});

describe("odczyt zmiennych środowiskowych", () => {
  it("env zwraca wartość domyślną przy braku zmiennej", () => {
    expect(env(KLUCZ, "domyślna")).toBe("domyślna");
    process.env[KLUCZ] = "x";
    expect(env(KLUCZ, "domyślna")).toBe("x");
  });

  it("flaga rozpoznaje true/1/tak i domyślną", () => {
    expect(flaga(KLUCZ, true)).toBe(true);
    process.env[KLUCZ] = "false";
    expect(flaga(KLUCZ, true)).toBe(false);
    process.env[KLUCZ] = "tak";
    expect(flaga(KLUCZ)).toBe(true);
    process.env[KLUCZ] = "1";
    expect(flaga(KLUCZ)).toBe(true);
  });

  it("liczbaEnv odrzuca wartości niebędące liczbą", () => {
    process.env[KLUCZ] = "abc";
    expect(liczbaEnv(KLUCZ, 7)).toBe(7);
    process.env[KLUCZ] = "42";
    expect(liczbaEnv(KLUCZ, 7)).toBe(42);
  });

  it("wymaganeEnv zgłasza brak zmiennej zamiast działać z wartością sztywną", () => {
    expect(() => wymaganeEnv(KLUCZ)).toThrow(/brak wymaganej zmiennej/);
  });
});
