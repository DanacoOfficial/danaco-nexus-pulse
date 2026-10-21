// @nexus-ziko/ui — tokeny projektowe (jedno źródło wartości identyfikacji; księga marki docs/marka).
// Ziko jest produktem w rodzinie Danaco Nexus: neutralne i akcent Iris wspólne z rodziną, gradient własny
// Grafit-cyjan tylko w znaku, ikonie i ekranie startowym (dyscyplina użycia jak w rodzinie).

export const kolory = {
  // neutralne rodziny (granatowo-grafitowe)
  app: "#0D0F17",
  side: "#191B25",
  raised: "#191B25",
  line: "#292C37",
  fg: "#F9FAFE",
  muted: "#C8CCD6",
  subtle: "#9A9EA9",
  // akcent rodziny
  iris: "#7B5CFF",
  irisFill: "#754DF7",
  // paleta własna Ziko (Grafit-cyjan) — sygnatura głosu i stanów
  lod: "#7FEFFF",
  cyjan: "#3FB6C9",
  stal: "#3C5A66",
  antracyt: "#141B22",
  ok: "#44C384",
  ostrzezenie: "#DF9728",
  blad: "#FE758B",
} as const;

export type NazwaKoloru = keyof typeof kolory;

/** Gradient znaku (135°), wyłącznie znak, ikona, ekran startowy. */
export const gradientZnaku = [
  { pozycja: 0, kolor: kolory.lod },
  { pozycja: 0.32, kolor: kolory.cyjan },
  { pozycja: 0.66, kolor: kolory.stal },
  { pozycja: 1, kolor: kolory.antracyt },
] as const;

/** Stany rozmowy i ich sygnatura świetlna (spójne z kontraktem StanAsystenta). */
export const stanySwiatla = {
  bezczynny: { kolor: kolory.cyjan, intensywnosc: 0.3, puls: 0.2 },
  nasluch: { kolor: kolory.lod, intensywnosc: 0.7, puls: 0.8 },
  myslenie: { kolor: kolory.iris, intensywnosc: 0.8, puls: 1.4 },
  mowa: { kolor: kolory.lod, intensywnosc: 1.0, puls: 3.0 },
} as const;

export const typografia = {
  display: "'Figtree', system-ui, sans-serif",
  sans: "'Figtree', 'Inter', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export const odstepy = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 } as const;
export const promienie = { sm: 6, md: 12, lg: 20, pelny: 9999 } as const;
export const czasy = { szybko: 150, srednio: 300, wolno: 600 } as const;

/** Slogan marki (zdanie pod logotypem i w ekranie wejścia). */
export const slogan = "Nexus, powiedz mi…" as const;

export const tokeny = { kolory, gradientZnaku, stanySwiatla, typografia, odstepy, promienie, czasy, slogan } as const;
