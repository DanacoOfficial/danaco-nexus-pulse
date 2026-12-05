// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/ui/src/tokens.ts
// Responsibility:   Design tokens (colors, typography, state colors) as the single source of identity values.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// @nexus-pulse/ui — tokeny projektowe (jedno źródło wartości identyfikacji).
// Pulse jest produktem w rodzinie Danaco Nexus: neutralne i akcent Iris wspólne z rodziną, gradient własny
// bursztyn–czerwień–iris tylko w znaku, ikonie i ekranie startowym (dyscyplina użycia jak w rodzinie).

export const colors = {
  // Poniższe kolory tworzą neutralne rodziny (granatowo-grafitowe).
  app: "#0D0F17",
  side: "#191B25",
  raised: "#191B25",
  line: "#292C37",
  fg: "#F9FAFE",
  muted: "#C8CCD6",
  subtle: "#9A9EA9",
  // Poniższy kolor jest akcentem rodziny.
  iris: "#7B5CFF",
  irisFill: "#754DF7",
  // Poniższa paleta należy do Pulse i tworzy sygnaturę głosu i stanów.
  rec: "#FF3D5A",
  lod: "#4DDCFF",
  amber: "#FFB14A",
  ok: "#44C384",
  warning: "#DF9728",
  error: "#FE758B",
} as const;

export type ColorName = keyof typeof colors;

/** Gradient znaku (135°) służy wyłącznie do znaku, ikony i ekranu startowego. */
export const markGradient = [
  { position: 0, color: colors.amber },
  { position: 0.45, color: colors.rec },
  { position: 1, color: colors.iris },
] as const;

/** Stany rozmowy i ich sygnatura świetlna są spójne z kontraktem AssistantState. */
export const lightStates = {
  idle: { color: colors.iris, intensity: 0.3, puls: 0.2 },
  listening: { color: colors.rec, intensity: 0.7, puls: 0.8 },
  thinking: { color: colors.iris, intensity: 0.8, puls: 1.4 },
  speaking: { color: colors.lod, intensity: 1.0, puls: 3.0 },
} as const;

export const typography = {
  display: "'Figtree', system-ui, sans-serif",
  sans: "'Figtree', 'Inter', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export const gaps = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 } as const;
export const radii = { sm: 6, md: 12, lg: 20, full: 9999 } as const;
export const times = { fast: 150, average: 300, slow: 600 } as const;

/** Slogan marki to zdanie pod logotypem i na ekranie wejścia. */
export const slogan = "Twój głos. Żywa odpowiedź." as const;

export const tokens = { colors, markGradient, lightStates, typography, gaps, radii, times, slogan } as const;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
