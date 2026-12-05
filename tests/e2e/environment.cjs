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

  if (problems.length > 0) throw new ConfigurationError(problems);
  return { baseURL, report: report ?? "", locale, workers };
}

module.exports = { ConfigurationError, PREFIX, readEnvironment };
