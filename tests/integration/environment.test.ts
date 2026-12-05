// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/integration/environment.test.ts
// Responsibility:   Checks that .env.example describes every variable, that process.env is read only in configuration modules and the e2e environment module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { inspectServiceConfiguration } from "../../packages/typescript/src/index.js";
import { describeConfiguration as describeAccounts } from "../../services/accounts/src/config.js";
import { describeConfiguration as describeApi } from "../../services/api/src/config.js";
import { WEB_VARIABLES } from "../../apps/web/src/lib/config";

const require = createRequire(import.meta.url);
const { ConfigurationError, readEnvironment } = require("../e2e/environment.cjs") as {
  ConfigurationError: new (problems: string[]) => Error & { problems: string[] };
  readEnvironment: (source: Record<string, string>) => {
    baseURL: string;
    report: string;
    locale: string;
    workers: number;
    timeout: number;
    expectTimeout: number;
    retries: number;
  };
};

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const EXAMPLE = readFileSync(`${ROOT}.env.example`, "utf8");

function exampleNames(): string[] {
  return [...EXAMPLE.matchAll(/^#?\s*([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1] as string);
}

describe("opis zmiennych w .env.example", () => {
  it("każda zmienna usług i aplikacji web jest opisana w .env.example", () => {
    const declared = [
      ...inspectServiceConfiguration("services/api", describeApi),
      ...inspectServiceConfiguration("services/accounts", describeAccounts),
    ].map((declaration) => declaration.name);
    const names = new Set(exampleNames());
    const missing = [...declared, ...WEB_VARIABLES].filter((name) => !names.has(name));
    expect(missing).toEqual([]);
  });

  it("wszystkie zmienne projektu mają przedrostek DANACO_NEXUS_PULSE_ (poza PORT i HOSTNAME serwera Next.js)", () => {
    const foreign = exampleNames().filter(
      (name) => !name.startsWith("DANACO_NEXUS_PULSE_") && !["PORT", "HOSTNAME"].includes(name),
    );
    expect(foreign).toEqual([]);
  });
});

describe("odczyt środowiska w kodzie", () => {
  const MODULES = new Set([
    "packages/typescript/src/environment.ts",
    "packages/typescript/src/server.ts",
    "apps/web/src/lib/config.ts",
    "tests/e2e/environment.cjs",
  ]);

  function sourceFiles(directory: string): string[] {
    return readdirSync(directory).flatMap((name) => {
      if (["node_modules", "dist", ".next", "tests", "fixtures"].includes(name)) return [];
      const path = `${directory}${name}`;
      return statSync(path).isDirectory() ? sourceFiles(`${path}/`) : /\.(ts|tsx|mjs|cjs)$/.test(name) ? [path] : [];
    });
  }

  it("process.env występuje tylko w modułach konfiguracji", () => {
    const offenders = ["apps/web/", "services/api/", "services/accounts/", "packages/"]
      .flatMap((directory) => sourceFiles(`${ROOT}${directory}`))
      .map((path) => path.slice(ROOT.length))
      .filter((path) => !MODULES.has(path))
      .filter((path) => /process\.env/.test(readFileSync(`${ROOT}${path}`, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("konfiguracja testów e2e", () => {
  it("wymaga adresu badanego etapu", () => {
    expect(() => readEnvironment({})).toThrow(/DANACO_NEXUS_PULSE_E2E_URL: brak wymaganej zmiennej/);
  });

  it("przyjmuje wartości domyślne i odrzuca błędne", () => {
    expect(readEnvironment({ DANACO_NEXUS_PULSE_E2E_URL: "https://pulse.example.test" })).toEqual({
      baseURL: "https://pulse.example.test",
      report: "",
      locale: "pl-PL",
      workers: 2,
      timeout: 90000,
      expectTimeout: 20000,
      retries: 1,
    });
    let error: (Error & { problems: string[] }) | undefined;
    try {
      readEnvironment({
        DANACO_NEXUS_PULSE_E2E_URL: "ftp://x",
        DANACO_NEXUS_PULSE_E2E_REPORT: "raport.json",
        DANACO_NEXUS_PULSE_E2E_LOCALE: "polski",
        DANACO_NEXUS_PULSE_E2E_WORKERS: "0",
      });
    } catch (caught) {
      error = caught as Error & { problems: string[] };
    }
    expect(error).toBeInstanceOf(ConfigurationError);
    expect(error?.problems).toHaveLength(4);
    expect(() =>
      readEnvironment({
        DANACO_NEXUS_PULSE_E2E_URL: "https://x.test",
        DANACO_NEXUS_PULSE_E2E_TIMEOUT_MS: "1",
        DANACO_NEXUS_PULSE_E2E_RETRIES: "-1",
      }),
    ).toThrow(/TIMEOUT_MS[^]*RETRIES/);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
