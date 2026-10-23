import { afterEach, describe, expect, it } from "vitest";
import { env, flaga, liczbaEnv, wymaganeEnv } from "./index.js";

const NAZWA_ZMIENNEJ = "NEXUS_PULSE_TEST_ZMIENNA";

afterEach(() => {
  delete process.env[NAZWA_ZMIENNEJ];
});

describe("odczyt zmiennych środowiskowych", () => {
  it("env zwraca wartość domyślną przy braku zmiennej", () => {
    expect(env(NAZWA_ZMIENNEJ, "domyślna")).toBe("domyślna");
    process.env[NAZWA_ZMIENNEJ] = "x";
    expect(env(NAZWA_ZMIENNEJ, "domyślna")).toBe("x");
  });

  it("flaga rozpoznaje true/1/tak i domyślną", () => {
    expect(flaga(NAZWA_ZMIENNEJ, true)).toBe(true);
    process.env[NAZWA_ZMIENNEJ] = "false";
    expect(flaga(NAZWA_ZMIENNEJ, true)).toBe(false);
    process.env[NAZWA_ZMIENNEJ] = "tak";
    expect(flaga(NAZWA_ZMIENNEJ)).toBe(true);
    process.env[NAZWA_ZMIENNEJ] = "1";
    expect(flaga(NAZWA_ZMIENNEJ)).toBe(true);
  });

  it("liczbaEnv odrzuca wartości niebędące liczbą", () => {
    process.env[NAZWA_ZMIENNEJ] = "abc";
    expect(liczbaEnv(NAZWA_ZMIENNEJ, 7)).toBe(7);
    process.env[NAZWA_ZMIENNEJ] = "42";
    expect(liczbaEnv(NAZWA_ZMIENNEJ, 7)).toBe(42);
  });

  it("wymaganeEnv zgłasza brak zmiennej zamiast działać z wartością sztywną", () => {
    expect(() => wymaganeEnv(NAZWA_ZMIENNEJ)).toThrow(/brak wymaganej zmiennej/);
  });
});
