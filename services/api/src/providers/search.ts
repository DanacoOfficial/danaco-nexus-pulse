// services/api — dostęp do internetu przez Google Programmable Search (JSON API). Daje asystentowi aktualne fakty.
import { config } from "../config.js";
import type { ZrodloInternetowe } from "@nexus-pulse/contracts";

interface PozycjaWyniku {
  title?: string;
  link?: string;
  snippet?: string;
}

/** Wyszukuje w internecie; zwraca listę źródeł. Pusta lista, gdy wyszukiwanie wyłączone lub niedostępne. */
export async function szukajWSieci(zapytanie: string, sygnal: AbortSignal): Promise<ZrodloInternetowe[]> {
  if (!config.funkcje.wyszukiwanie) return [];
  const klucz = config.google.key();
  const silnik = config.google.search.engineId;
  if (!klucz || !silnik || !zapytanie.trim()) return [];

  const url = new URL("https://www.googleapis.com/customsearch/v1");
  url.searchParams.set("key", klucz);
  url.searchParams.set("cx", silnik);
  url.searchParams.set("q", zapytanie);
  url.searchParams.set("num", String(config.google.search.maxWynikow));
  url.searchParams.set("hl", "pl");

  const odp = await fetch(url, { signal: sygnal });
  if (!odp.ok) return [];
  const dane = (await odp.json()) as { items?: PozycjaWyniku[] };
  return (dane.items ?? [])
    .slice(0, config.google.search.maxWynikow)
    .map((p) => ({ tytul: p.title ?? "", url: p.link ?? "", fragment: p.snippet ?? "" }))
    .filter((z) => z.url);
}
