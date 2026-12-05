// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/typescript/src/configuration.ts
// Responsibility:   Shared variables read through the environment reader: stage, version and service feature flags with defaults.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/core — zmienne wspólne dla składników: etap, wersja i flagi funkcji (jedno miejsce wartości domyślnych).

import { readFileSync } from "node:fs";
import type { EnvironmentReader } from "./environment.js";

export const STAGES = ["staging", "production"] as const;
export type Stage = (typeof STAGES)[number];

export const DEFAULT_STAGE: Stage = "staging";

/** Etap uruchomienia (DANACO_NEXUS_PULSE_STAGE). */
export function readStage(reader: EnvironmentReader): Stage {
  return reader.text("STAGE", { default: DEFAULT_STAGE, allowed: STAGES }) as Stage;
}

/** Wersja programu: plik VERSION wydania, a bez niego DANACO_NEXUS_PULSE_VERSION (domyślnie „dev”). */
export function readVersion(reader: EnvironmentReader): string {
  const fromEnvironment = reader.text("VERSION", { default: "dev" });
  try {
    return readFileSync(new URL("../../../VERSION", import.meta.url), "utf8").trim();
  } catch {
    return fromEnvironment;
  }
}

/** Flagi funkcji produktu czytane przez usługę api (tryb głosowy, tekstowy, wyszukiwanie w internecie, pamięć rozmów). */
export function readServiceFeatures(reader: EnvironmentReader): {
  readonly voice: boolean;
  readonly text: boolean;
  readonly search: boolean;
  readonly memory: boolean;
} {
  return {
    voice: reader.flag("FEATURE_VOICE", { default: true }),
    text: reader.flag("FEATURE_TEXT", { default: true }),
    search: reader.flag("FEATURE_WEB_SEARCH", { default: true }),
    memory: reader.flag("FEATURE_MEMORY", { default: false }),
  };
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
