// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/typescript/tests/index.test.ts
// Responsibility:   Tests the environment reader: prefix, required variables, each type, secret files, shared variables and inspection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { describe, expect, it } from "vitest";
import {
  ConfigurationError,
  ENVIRONMENT_PREFIX,
  EnvironmentReader,
  NODE_SECRET_FILES,
  inspectConfiguration,
  readConfiguration,
  readServiceFeatures,
  readStage,
  type EnvironmentSource,
} from "../src/index.js";

const FIXTURE_SECRET = new URL("./fixtures/secret.txt", import.meta.url).pathname;

function reader(source: EnvironmentSource): EnvironmentReader {
  return new EnvironmentReader("test", source, NODE_SECRET_FILES);
}

function problemsOf(action: (r: EnvironmentReader) => void, source: EnvironmentSource = {}): readonly string[] {
  const r = reader(source);
  action(r);
  try {
    r.finish();
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigurationError);
    return (error as ConfigurationError).problems;
  }
  return [];
}

describe("przedrostek i nazwy zmiennych", () => {
  it("dodaje przedrostek DANACO_NEXUS_PULSE_ do każdej zmiennej", () => {
    const r = reader({ DANACO_NEXUS_PULSE_NAME: "wartość", NAME: "zła" });
    expect(ENVIRONMENT_PREFIX).toBe("DANACO_NEXUS_PULSE_");
    expect(r.text("NAME", { default: "x" })).toBe("wartość");
    expect(r.declarations()[0]?.name).toBe("DANACO_NEXUS_PULSE_NAME");
  });

  it("odrzuca nazwę spoza wzorca (błąd programisty, nie konfiguracji)", () => {
    expect(() => reader({}).text("nazwa-z-błędem", { default: "" })).toThrow(/niepoprawna nazwa/);
  });
});

describe("zmienne wymagane", () => {
  it("brak wymaganej zmiennej daje błąd startu z pełną nazwą", () => {
    const r = reader({});
    r.integer("API_PORT", { required: true });
    expect(() => r.finish()).toThrow(/DANACO_NEXUS_PULSE_API_PORT: brak wymaganej zmiennej/);
  });

  it("pusta wartość liczy się jako brak", () => {
    expect(problemsOf((r) => r.text("X", { required: true }), { DANACO_NEXUS_PULSE_X: "" })).toHaveLength(1);
  });

  it("zbiera wszystkie problemy w jednym wyjątku", () => {
    const r = reader({ DANACO_NEXUS_PULSE_B: "abc" });
    r.text("A", { required: true });
    r.integer("B", { default: 1 });
    try {
      r.finish();
      expect.unreachable();
    } catch (error) {
      const message = (error as ConfigurationError).message;
      expect(message).toContain("liczba problemów: 2");
      expect(message).toContain("DANACO_NEXUS_PULSE_A");
      expect(message).toContain("DANACO_NEXUS_PULSE_B");
    }
  });
});

describe("walidacja typów", () => {
  it("tekst z listą dozwolonych wartości i wzorcem", () => {
    expect(
      problemsOf((r) => r.text("MODE", { default: "a", allowed: ["a", "b"] }), { DANACO_NEXUS_PULSE_MODE: "c" })[0],
    ).toMatch(/niedozwolona; dozwolone: a, b/);
    expect(
      problemsOf((r) => r.text("MAIL", { default: "a@b.pl", pattern: /^\S+@\S+$/ }), {
        DANACO_NEXUS_PULSE_MAIL: "brak",
      })[0],
    ).toMatch(/nie pasuje do wzorca/);
  });

  it("liczba całkowita: wartość domyślna, błędny tekst i zakres", () => {
    expect(reader({}).integer("N", { default: 7 })).toBe(7);
    expect(reader({ DANACO_NEXUS_PULSE_N: "42" }).integer("N", { default: 7 })).toBe(42);
    expect(problemsOf((r) => r.integer("N", { default: 7 }), { DANACO_NEXUS_PULSE_N: "abc" })[0]).toMatch(
      /nie jest liczbą całkowitą/,
    );
    expect(problemsOf((r) => r.integer("N", { default: 7 }), { DANACO_NEXUS_PULSE_N: "1.5" })[0]).toMatch(
      /nie jest liczbą całkowitą/,
    );
    expect(
      problemsOf((r) => r.integer("N", { default: 7, min: 1, max: 10 }), { DANACO_NEXUS_PULSE_N: "0" })[0],
    ).toMatch(/mniejsza niż 1/);
    expect(
      problemsOf((r) => r.integer("N", { default: 7, min: 1, max: 10 }), { DANACO_NEXUS_PULSE_N: "11" })[0],
    ).toMatch(/większa niż 10/);
  });

  it("liczba dziesiętna z zakresem", () => {
    expect(reader({ DANACO_NEXUS_PULSE_R: "1.25" }).decimal("R", { default: 1, min: 0.25, max: 2 })).toBe(1.25);
    expect(
      problemsOf((r) => r.decimal("R", { default: 1, min: 0.25, max: 2 }), { DANACO_NEXUS_PULSE_R: "3" })[0],
    ).toMatch(/większa niż 2/);
    expect(problemsOf((r) => r.decimal("R", { default: 1 }), { DANACO_NEXUS_PULSE_R: "x" })[0]).toMatch(
      /nie jest liczbą/,
    );
  });

  it("flaga rozpoznaje 1/true/tak i 0/false/nie, a inną wartość odrzuca", () => {
    expect(reader({}).flag("F", { default: true })).toBe(true);
    expect(reader({ DANACO_NEXUS_PULSE_F: "TAK" }).flag("F", { default: false })).toBe(true);
    expect(reader({ DANACO_NEXUS_PULSE_F: "false" }).flag("F", { default: true })).toBe(false);
    expect(problemsOf((r) => r.flag("F", { default: true }), { DANACO_NEXUS_PULSE_F: "może" })[0]).toMatch(
      /nie jest flagą/,
    );
  });

  it("lista rozdzielona przecinkami pomija puste elementy", () => {
    expect(reader({ DANACO_NEXUS_PULSE_L: " a@b.pl, ,c@d.pl " }).list("L", { default: [] })).toEqual([
      "a@b.pl",
      "c@d.pl",
    ]);
    expect(reader({}).list("L", { default: ["x"] })).toEqual(["x"]);
  });

  it("adres URL: protokół i składnia", () => {
    expect(reader({ DANACO_NEXUS_PULSE_U: "http://127.0.0.1:1" }).url("U", { default: "" })).toBe("http://127.0.0.1:1");
    expect(problemsOf((r) => r.url("U", { default: "" }), { DANACO_NEXUS_PULSE_U: "nie adres" })[0]).toMatch(
      /nie jest adresem URL/,
    );
    expect(problemsOf((r) => r.url("U", { default: "" }), { DANACO_NEXUS_PULSE_U: "ftp://host" })[0]).toMatch(
      /protokół ftp:/,
    );
  });

  it("ścieżka musi być bezwzględna", () => {
    expect(problemsOf((r) => r.path("P", { required: true }), { DANACO_NEXUS_PULSE_P: "wzgledna/sciezka" })[0]).toMatch(
      /nie jest bezwzględna/,
    );
    expect(reader({ DANACO_NEXUS_PULSE_P: "/a/b" }).path("P", { required: true })).toBe("/a/b");
  });
});

describe("plik z sekretem", () => {
  it("czyta zawartość pliku i przycina białe znaki", () => {
    const secret = reader({ DANACO_NEXUS_PULSE_S_FILE: FIXTURE_SECRET }).secretFile("S_FILE", { required: true });
    expect(secret()).toBe("wartosc-testowa");
  });

  it("brak wymaganego pliku i plik nieczytelny to błąd startu bez ujawniania wartości", () => {
    expect(problemsOf((r) => r.secretFile("S_FILE", { required: true }))[0]).toMatch(/brak wymaganej zmiennej/);
    const problem = problemsOf((r) => r.secretFile("S_FILE", { optional: true }), {
      DANACO_NEXUS_PULSE_S_FILE: "/nie/ma/takiego/pliku",
    })[0];
    expect(problem).toMatch(/nie istnieje albo nie jest czytelny/);
  });

  it("poza serwerem (bez dostępu do plików) ustawiona zmienna z plikiem jest błędem", () => {
    const r = new EnvironmentReader("web", { DANACO_NEXUS_PULSE_S_FILE: "/a/b" });
    r.secretFile("S_FILE", { optional: true });
    expect(() => r.finish()).toThrow(/nie jest dostępny w tym środowisku/);
  });

  it("opcjonalny sekret bez zmiennej zwraca pusty tekst", () => {
    expect(reader({}).secretFile("S_FILE", { optional: true })()).toBe("");
  });
});

describe("zmienne wspólne", () => {
  it("etap ma jedną wartość domyślną staging i dopuszcza tylko znane etapy", () => {
    expect(readStage(reader({}))).toBe("staging");
    expect(readStage(reader({ DANACO_NEXUS_PULSE_STAGE: "production" }))).toBe("production");
    expect(problemsOf((r) => readStage(r), { DANACO_NEXUS_PULSE_STAGE: "test" })[0]).toMatch(
      /dozwolone: staging, production/,
    );
  });

  it("flagi funkcji mają wartości domyślne", () => {
    expect(readServiceFeatures(reader({}))).toEqual({ voice: true, text: true, search: true, memory: false });
  });
});

describe("readConfiguration i inspectConfiguration", () => {
  it("readConfiguration zgłasza błąd z nazwą składnika, a inspectConfiguration wypisuje deklaracje", () => {
    const describe = (r: EnvironmentReader) => ({
      port: r.integer("PORT", { required: true }),
      host: r.text("HOST", { default: "127.0.0.1" }),
    });
    expect(() => readConfiguration("services/test", describe, {})).toThrow(/\(services\/test\)/);
    expect(readConfiguration("services/test", describe, { DANACO_NEXUS_PULSE_PORT: "9" })).toEqual({
      port: 9,
      host: "127.0.0.1",
    });
    expect(inspectConfiguration("services/test", describe).map((d) => [d.name, d.required, d.defaultValue])).toEqual([
      ["DANACO_NEXUS_PULSE_PORT", true, undefined],
      ["DANACO_NEXUS_PULSE_HOST", false, "127.0.0.1"],
    ]);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
