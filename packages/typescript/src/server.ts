// @nexus-pulse/core — odczyt konfiguracji po stronie serwera (usługi Node): dostęp do plików z sekretami.
// Przeglądarka i konfiguracja aplikacji web używają samego modułu environment.ts (bez node:fs).

import { accessSync, constants, readFileSync } from "node:fs";
import {
  inspectConfiguration,
  readConfiguration,
  type Declaration,
  type EnvironmentReader,
  type EnvironmentSource,
  type SecretFiles,
} from "./environment.js";

export const NODE_SECRET_FILES: SecretFiles = {
  readable: (path) => {
    try {
      accessSync(path, constants.R_OK);
      return true;
    } catch {
      return false;
    }
  },
  read: (path) => readFileSync(path, "utf8"),
};

/** Konfiguracja usługi Node (ze zmiennych procesu albo z podanego źródła) z odczytem plików sekretów. */
export function readServiceConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
  source?: EnvironmentSource,
): T {
  return readConfiguration(scope, describe, source, NODE_SECRET_FILES);
}

/** Zmienne opisane przez składnik usługi (do kontroli .env.example). */
export function inspectServiceConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
): readonly Declaration[] {
  return inspectConfiguration(scope, describe, NODE_SECRET_FILES);
}
