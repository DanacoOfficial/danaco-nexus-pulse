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
