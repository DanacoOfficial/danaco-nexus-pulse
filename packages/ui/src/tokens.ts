// @nexus-ziko/ui — tokeny projektowe (jedno źródło wartości identyfikacji wizualnej; księga marki docs/marka).
// Używane przez aplikację (apps/web) i komponenty; wartości odwzorowane też w tokens.css jako zmienne CSS.

export const kolory = {
  void: "#05070D",
  abyss: "#0A1120",
  cyan: "#36E6FF",
  blue: "#1E6CFF",
  amber: "#FF7A1A",
  ember: "#FF3B2F",
  ice: "#E6F4FF",
  mist: "#8FA6C4",
  ok: "#38E8A0",
} as const;

export type NazwaKoloru = keyof typeof kolory;

/** Stany rozmowy i ich sygnatura świetlna (spójne z kontraktem StanAsystenta). */
export const stanySwiatla = {
  bezczynny: { kolor: kolory.cyan, intensywnosc: 0.35, puls: 0.2 },
  nasluch: { kolor: kolory.cyan, intensywnosc: 0.7, puls: 0.8 },
  myslenie: { kolor: kolory.blue, intensywnosc: 0.8, puls: 1.4 },
  mowa: { kolor: kolory.amber, intensywnosc: 1.0, puls: 3.0 },
} as const;

export const typografia = {
  display: "'Space Grotesk', 'Orbitron', system-ui, sans-serif",
  sans: "'Inter', system-ui, -apple-system, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

export const odstepy = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40, xxl: 64 } as const;
export const promienie = { sm: 6, md: 12, lg: 20, pelny: 9999 } as const;
export const czasy = { szybko: 150, srednio: 300, wolno: 600 } as const;

export const tokeny = { kolory, stanySwiatla, typografia, odstepy, promienie, czasy } as const;
