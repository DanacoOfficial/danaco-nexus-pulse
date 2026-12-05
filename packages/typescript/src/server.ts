// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/typescript/src/server.ts
// Responsibility:   Node-only helpers: secret file access for the reader and service configuration loading.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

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

/** Odczytuje konfigurację usługi Node ze zmiennych procesu albo z podanego źródła wraz z plikami sekretów. */
export function readServiceConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
  source?: EnvironmentSource,
): T {
  return readConfiguration(scope, describe, source, NODE_SECRET_FILES);
}

/** Zwraca zmienne opisane przez składnik usługi (do kontroli .env.example). */
export function inspectServiceConfiguration<T>(
  scope: string,
  describe: (reader: EnvironmentReader) => T,
): readonly Declaration[] {
  return inspectConfiguration(scope, describe, NODE_SECRET_FILES);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
