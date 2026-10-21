// @nexus-ziko/core — wspólna konfiguracja i odczyt zmiennych środowiskowych dla całego monorepo.
// Zasada: zero kodu sztywnego. Wartości biorą się ze zmiennych środowiskowych i flag funkcji; sekrety z plików
// wskazanych zmiennymi *_FILE (nigdy z kodu ani z argumentów widocznych w `ps`).

import { readFileSync } from "node:fs";

/** Zmienna tekstowa z wartością domyślną. */
export function env(nazwa: string, domyslna = ""): string {
  const v = process.env[nazwa];
  return v === undefined || v === "" ? domyslna : v;
}

/** Zmienna wymagana; brak = wyjątek (zatrzymanie startu usługi zamiast cichego działania z wartością sztywną). */
export function wymaganeEnv(nazwa: string): string {
  const v = process.env[nazwa];
  if (v === undefined || v === "") throw new Error(`brak wymaganej zmiennej środowiskowej: ${nazwa}`);
  return v;
}

/** Flaga funkcji (feature flag). */
export function flaga(nazwa: string, domyslna = false): boolean {
  const v = process.env[nazwa];
  if (v === undefined || v === "") return domyslna;
  return v === "1" || v.toLowerCase() === "true" || v.toLowerCase() === "tak";
}

/** Liczba całkowita ze zmiennej. */
export function liczbaEnv(nazwa: string, domyslna: number): number {
  const v = process.env[nazwa];
  if (v === undefined || v === "") return domyslna;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : domyslna;
}

/** Odczyt sekretu z pliku wskazanego zmienną `<NAZWA>_FILE`; wartość nigdy nie trafia do logów. */
export function sekretZPliku(nazwaFile: string): string {
  const sciezka = process.env[nazwaFile];
  if (!sciezka) throw new Error(`brak zmiennej wskazującej plik sekretu: ${nazwaFile}`);
  return readFileSync(sciezka, "utf8").trim();
}

/** Flagi funkcji produktu — jeden punkt odczytu. */
export const funkcje = {
  glos: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_VOICE", true),
  tekst: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_TEXT", true),
  wyszukiwanie: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_WEB_SEARCH", true),
  konta: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_ACCOUNTS", true),
  pamiec: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_MEMORY", false),
  pwaAutoupdate: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_PWA_AUTOUPDATE", true),
  twarz3d: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_FACE_3D", true),
  animacjaWejscia: () => flaga("DANACO_NEXUS_ZIKO_FEATURE_INTRO_ANIMATION", true),
};

/** Etap uruchomienia. */
export function etap(): string {
  return env("NEXUS_ZIKO_STAGE", "staging");
}

/** Wersja programu z pliku VERSION wydania (albo „dev"). */
export function wersja(): string {
  try {
    return readFileSync(new URL("../../../VERSION", import.meta.url), "utf8").trim();
  } catch {
    return env("NEXUS_ZIKO_VERSION", "dev");
  }
}
