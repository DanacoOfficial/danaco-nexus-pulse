// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/e2e/environment.cjs
// Responsibility:   Single configuration module of the e2e tests: reads DANACO_NEXUS_PULSE_E2E_* values and validates them before the run.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// Konfiguracja środowiska testów e2e Nexus Pulse: jedyne miejsce odczytu zmiennych DANACO_NEXUS_PULSE_E2E_*
// (typ, wartość domyślna albo wymagana, walidacja przy starcie). Opis każdej zmiennej jest w .env.example.

const PREFIX = "DANACO_NEXUS_PULSE_E2E_";

class ConfigurationError extends Error {
  constructor(problems) {
    super(
      "Błędna konfiguracja środowiska (tests/e2e), liczba problemów: " +
        problems.length +
        "\n" +
        problems.map((p) => " - " + p).join("\n"),
    );
    this.name = "ConfigurationError";
    this.problems = problems;
  }
}

/** @param {Record<string, string | undefined>} source */
function readEnvironment(source = process.env) {
  const problems = [];
  const read = (name) => {
    const value = source[PREFIX + name];
    return value === undefined || value === "" ? undefined : value;
  };

  // adres badanego etapu (wymagany): https://<host> bez ścieżki
  let baseURL = read("URL");
  if (baseURL === undefined) {
    problems.push(PREFIX + "URL: brak wymaganej zmiennej (adres badanego etapu, na przykład adres stagingu)");
    baseURL = "";
  } else {
    try {
      const parsed = new URL(baseURL);
      if (!["http:", "https:"].includes(parsed.protocol))
        problems.push(PREFIX + "URL: protokół " + parsed.protocol + " jest niedozwolony (http albo https)");
    } catch {
      problems.push(PREFIX + "URL: wartość [" + baseURL + "] nie jest adresem URL");
    }
  }

  // plik raportu JSON (opcjonalny): ścieżka bezwzględna; bez wartości raport JSON nie powstaje
  const report = read("REPORT");
  if (report !== undefined && !report.startsWith("/"))
    problems.push(PREFIX + "REPORT: ścieżka [" + report + "] nie jest bezwzględna");

  const locale = read("LOCALE") ?? "pl-PL";
  if (!/^[a-z]{2,3}-[A-Z]{2}$/.test(locale))
    problems.push(PREFIX + "LOCALE: wartość [" + locale + "] nie jest ustawieniem regionalnym (na przykład pl-PL)");

  const workersText = read("WORKERS") ?? "2";
  const workers = Number(workersText);
  if (!/^\d+$/.test(workersText) || workers < 1 || workers > 16)
    problems.push(PREFIX + "WORKERS: wartość [" + workersText + "] nie jest liczbą całkowitą z zakresu 1-16");

  const integer = (name, fallback, min, max) => {
    const text = read(name) ?? String(fallback);
    const number = Number(text);
    if (!/^\d+$/.test(text) || number < min || number > max) {
      problems.push(PREFIX + name + ": wartość [" + text + "] nie jest liczbą całkowitą z zakresu " + min + "-" + max);
      return fallback;
    }
    return number;
  };
  const timeout = integer("TIMEOUT_MS", 90000, 1000, 600000);
  const expectTimeout = integer("EXPECT_TIMEOUT_MS", 20000, 500, 600000);
  const retries = integer("RETRIES", 1, 0, 10);

  if (problems.length > 0) throw new ConfigurationError(problems);
  return { baseURL, report: report ?? "", locale, workers, timeout, expectTimeout, retries };
}

module.exports = { ConfigurationError, PREFIX, readEnvironment };

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
