// @nexus-pulse/core — wspólna konfiguracja i odczyt zmiennych środowiskowych dla całego monorepo.
// Zasada: zero kodu sztywnego. Wartości biorą się ze zmiennych środowiskowych i flag funkcji; sekrety z plików
// wskazanych zmiennymi *_FILE (nigdy z kodu ani z argumentów widocznych w `ps`).

import { readFileSync } from "node:fs";

/** Zmienna tekstowa z wartością domyślną. */
export function env(name: string, fallback = ""): string {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

/** Zmienna wymagana; brak = wyjątek (zatrzymanie startu usługi zamiast cichego działania z wartością sztywną). */
export function requiredEnv(name: string): string {
  const v = process.env[name];
  if (v === undefined || v === "") throw new Error(`brak wymaganej zmiennej środowiskowej: ${name}`);
  return v;
}

/** Flaga funkcji (feature flag). */
export function flag(name: string, fallback = false): boolean {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "tak";
}

/** Liczba całkowita ze zmiennej. */
export function numberEnv(name: string, fallback: number): number {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : fallback;
}

/** Odczyt sekretu z pliku wskazanego zmienną `<NAZWA>_FILE`; wartość nigdy nie trafia do logów. */
export function secretFromFile(nazwaFile: string): string {
  const path = process.env[nazwaFile];
  if (!path) throw new Error(`brak zmiennej wskazującej plik sekretu: ${nazwaFile}`);
  return readFileSync(path, "utf8").trim();
}

/** Flagi funkcji produktu — jeden punkt odczytu. */
export const features = {
  voice: () => flag("DANACO_NEXUS_PULSE_FEATURE_VOICE", true),
  text: () => flag("DANACO_NEXUS_PULSE_FEATURE_TEXT", true),
  search: () => flag("DANACO_NEXUS_PULSE_FEATURE_WEB_SEARCH", true),
  accounts: () => flag("DANACO_NEXUS_PULSE_FEATURE_ACCOUNTS", true),
  memory: () => flag("DANACO_NEXUS_PULSE_FEATURE_MEMORY", false),
  pwaAutoupdate: () => flag("DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE", true),
  entryAnimation: () => flag("DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION", true),
};

/** Etap uruchomienia. */
export function stage(): string {
  return env("NEXUS_PULSE_STAGE", "staging");
}

/** Wersja programu z pliku VERSION wydania (albo „dev"). */
export function version(): string {
  try {
    return readFileSync(new URL("../../../VERSION", import.meta.url), "utf8").trim();
  } catch {
    return env("NEXUS_PULSE_VERSION", "dev");
  }
}
