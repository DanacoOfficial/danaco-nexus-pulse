// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/typescript/src/environment.ts
// Responsibility:   Environment reader: typed variables with defaults or required status, validation, secret files and one startup error listing every problem.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/core — jedyne miejsce, które czyta zmienne środowiskowe procesu (`process.env`).
// Każdy składnik opisuje swoje zmienne w jednym module konfiguracji (`config.ts`) przez EnvironmentReader: nazwa ma
// przedrostek DANACO_NEXUS_PULSE_, a każda zmienna ma typ, wartość domyślną albo status wymaganej oraz walidację.
// Plik sekretu czyta wstrzyknięty SecretFiles (serwer: server.ts), dzięki czemu moduł działa też w przeglądarce.
// Błędy zbiera `finish()` i zgłasza jednym wyjątkiem ConfigurationError, żeby start usługi kończył się czytelnym komunikatem
// (fail fast) zamiast cichego działania z wartością sztywną. Sekrety wyłącznie z plików wskazanych zmiennymi *_FILE.

/** Przedrostek wszystkich zmiennych środowiskowych projektu: DANACO_<PROJEKT>_<NAZWA>. */
export const ENVIRONMENT_PREFIX = "DANACO_NEXUS_PULSE_";

/** Interfejs czyta pliki z sekretami; w przeglądarce jest niedostępny (patrz server.ts). */
export interface SecretFiles {
  readonly readable: (path: string) => boolean;
  readonly read: (path: string) => string;
}

export type EnvironmentSource = Readonly<Record<string, string | undefined>>;

/** Opisuje wymaganą zmienną (`required`) albo wartość domyślną (`default`). */
export type Specification<T> = { readonly required: true } | { readonly default: T };

export interface Declaration {
  /** Zawiera pełną nazwę zmiennej z przedrostkiem. */
  readonly name: string;
  readonly kind: string;
  readonly required: boolean;
  readonly defaultValue: string | undefined;
}

export class ConfigurationError extends Error {
  readonly problems: readonly string[];

  constructor(scope: string, problems: readonly string[]) {
    super(
      `Błędna konfiguracja środowiska (${scope}), liczba problemów: ${problems.length}\n` +
        problems.map((problem) => ` - ${problem}`).join("\n"),
    );
    this.name = "ConfigurationError";
    this.problems = problems;
  }
}

const SHORT_NAME = /^[A-Z][A-Z0-9_]*$/;

function isRequired<T>(specification: Specification<T>): specification is { readonly required: true } {
  return "required" in specification;
}

export class EnvironmentReader {
  private readonly problems: string[] = [];
  private readonly declared: Declaration[] = [];

  constructor(
    private readonly scope: string,
    private readonly source: EnvironmentSource = process.env,
    private readonly files?: SecretFiles,
  ) {}

  /** Zawiera zmienne zadeklarowane do tej pory (do kontroli opisu w .env.example). */
  declarations(): readonly Declaration[] {
    return this.declared;
  }

  /** Zgłasza jeden wyjątek ze wszystkimi zebranymi problemami; bez problemów nic nie robi. */
  finish(): void {
    if (this.problems.length > 0) throw new ConfigurationError(this.scope, [...this.problems]);
  }

  private read<T>(
    shortName: string,
    kind: string,
    specification: Specification<T>,
    format: (value: T) => string,
  ): { name: string; value: string | undefined } {
    if (!SHORT_NAME.test(shortName)) throw new Error(`niepoprawna nazwa zmiennej środowiskowej: ${shortName}`);
    const name = ENVIRONMENT_PREFIX + shortName;
    this.declared.push({
      name,
      kind,
      required: isRequired(specification),
      defaultValue: isRequired(specification) ? undefined : format(specification.default),
    });
    const value = this.source[name];
    return { name, value: value === undefined || value === "" ? undefined : value };
  }

  private fail(name: string, message: string): void {
    this.problems.push(`${name}: ${message}`);
  }

  /** Zgłasza błąd zależności między zmiennymi (na przykład domyślny rozmiar strony większy od największego). */
  invalid(shortName: string, message: string): void {
    this.fail(ENVIRONMENT_PREFIX + shortName, message);
  }

  private missing(name: string, kind: string): void {
    this.fail(name, `brak wymaganej zmiennej (${kind})`);
  }

  /** Opisuje tekst, opcjonalnie ograniczony do listy wartości albo wzorca. */
  text(
    shortName: string,
    specification: Specification<string> & { readonly allowed?: readonly string[]; readonly pattern?: RegExp },
  ): string {
    const { name, value } = this.read(shortName, "tekst", specification, (v) => v);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "tekst");
        return "";
      }
      return specification.default;
    }
    if (specification.allowed && !specification.allowed.includes(value)) {
      this.fail(name, `wartość „${value}” jest niedozwolona; dozwolone: ${specification.allowed.join(", ")}`);
    } else if (specification.pattern && !specification.pattern.test(value)) {
      this.fail(name, `wartość „${value}” nie pasuje do wzorca ${String(specification.pattern)}`);
    }
    return value;
  }

  /** Opisuje liczbę całkowitą z zakresem. */
  integer(
    shortName: string,
    specification: Specification<number> & { readonly min?: number; readonly max?: number },
  ): number {
    const { name, value } = this.read(shortName, "liczba całkowita", specification, String);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "liczba całkowita");
        return 0;
      }
      return specification.default;
    }
    const parsed = Number(value);
    if (!/^-?\d+$/.test(value.trim()) || !Number.isSafeInteger(parsed)) {
      this.fail(name, `wartość „${value}” nie jest liczbą całkowitą`);
      return 0;
    }
    return this.checkRange(name, parsed, specification);
  }

  /** Opisuje liczbę dziesiętną z zakresem. */
  decimal(
    shortName: string,
    specification: Specification<number> & { readonly min?: number; readonly max?: number },
  ): number {
    const { name, value } = this.read(shortName, "liczba dziesiętna", specification, String);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "liczba dziesiętna");
        return 0;
      }
      return specification.default;
    }
    const parsed = Number(value);
    if (value.trim() === "" || !Number.isFinite(parsed)) {
      this.fail(name, `wartość „${value}” nie jest liczbą`);
      return 0;
    }
    return this.checkRange(name, parsed, specification);
  }

  private checkRange(name: string, parsed: number, range: { readonly min?: number; readonly max?: number }): number {
    if (range.min !== undefined && parsed < range.min)
      this.fail(name, `wartość ${parsed} jest mniejsza niż ${range.min}`);
    else if (range.max !== undefined && parsed > range.max)
      this.fail(name, `wartość ${parsed} jest większa niż ${range.max}`);
    return parsed;
  }

  /** Flaga: 1/true/tak albo 0/false/nie (wielkość liter bez znaczenia); inna wartość jest błędem. */
  flag(shortName: string, specification: Specification<boolean>): boolean {
    const { name, value } = this.read(shortName, "flaga", specification, String);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "flaga");
        return false;
      }
      return specification.default;
    }
    const normalized = value.trim().toLowerCase();
    if (["1", "true", "tak"].includes(normalized)) return true;
    if (["0", "false", "nie"].includes(normalized)) return false;
    this.fail(name, `wartość „${value}” nie jest flagą (dozwolone: 1, true, tak, 0, false, nie)`);
    return false;
  }

  /** Lista rozdzielona przecinkami; puste elementy są pomijane. */
  list(shortName: string, specification: Specification<readonly string[]>): readonly string[] {
    const { name, value } = this.read(shortName, "lista po przecinku", specification, (v) => v.join(","));
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "lista po przecinku");
        return [];
      }
      return specification.default;
    }
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  /** Opisuje adres URL (domyślnie http i https). Wartość domyślna pusta oznacza „nieustawiony”. */
  url(shortName: string, specification: Specification<string> & { readonly protocols?: readonly string[] }): string {
    const { name, value } = this.read(shortName, "adres URL", specification, (v) => v);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "adres URL");
        return "";
      }
      return specification.default;
    }
    const protocols = specification.protocols ?? ["http:", "https:"];
    try {
      const parsed = new URL(value);
      if (!protocols.includes(parsed.protocol)) {
        this.fail(name, `adres „${value}” ma protokół ${parsed.protocol}; dozwolone: ${protocols.join(", ")}`);
      }
    } catch {
      this.fail(name, `wartość „${value}” nie jest adresem URL`);
    }
    return value;
  }

  /** Opisuje ścieżkę bezwzględną. Wartość domyślna pusta oznacza „nieustawiona”. */
  path(shortName: string, specification: Specification<string>): string {
    const { name, value } = this.read(shortName, "ścieżka bezwzględna", specification, (v) => v);
    if (value === undefined) {
      if (isRequired(specification)) {
        this.missing(name, "ścieżka bezwzględna");
        return "";
      }
      return specification.default;
    }
    if (!value.startsWith("/")) this.fail(name, `ścieżka „${value}” nie jest bezwzględna`);
    return value;
  }

  /**
   * Odczytuje plik z sekretem wskazany zmienną. Plik musi być czytelny już przy starcie; zwrócona funkcja czyta go przy każdym
   * wywołaniu (zmiana pliku działa bez restartu), a wartość nigdy nie trafia do komunikatów błędów.
   * Nieustawiona zmienna opcjonalna daje funkcję zwracającą pusty tekst.
   */
  secretFile(
    shortName: string,
    specification: { readonly required: true } | { readonly optional: true },
  ): () => string {
    const required = "required" in specification;
    const { name, value } = this.read(
      shortName,
      "plik z sekretem",
      required ? { required: true } : { default: "" },
      (v) => v,
    );
    if (value === undefined) {
      if (required) this.missing(name, "plik z sekretem");
      return () => "";
    }
    const files = this.files;
    if (!files) {
      this.fail(name, "odczyt plików z sekretami nie jest dostępny w tym środowisku");
      return () => "";
    }
    if (!files.readable(value)) {
      this.fail(name, `plik „${value}” nie istnieje albo nie jest czytelny dla konta usługi`);
      return () => "";
    }
    return () => files.read(value).trim();
  }
}

/** Buduje konfigurację składnika: uruchamia opis zmiennych i zgłasza zebrane błędy jednym wyjątkiem. */
export function readConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
  source: EnvironmentSource = process.env,
  files?: SecretFiles,
): T {
  const reader = new EnvironmentReader(scope, source, files);
  const configuration = describe(reader);
  reader.finish();
  return configuration;
}

/** Zwraca listę zmiennych opisanych przez składnik (bez wyjątku przy braku wartości); do kontroli .env.example. */
export function inspectConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
  files?: SecretFiles,
): readonly Declaration[] {
  const reader = new EnvironmentReader(scope, {}, files);
  describe(reader);
  return reader.declarations();
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
