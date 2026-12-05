// services/api — dostęp do internetu przez Google Programmable Search (JSON API). Daje asystentowi aktualne fakty.
import { config } from "../config.js";
import type { WebSource } from "@nexus-pulse/contracts";

interface ResultItem {
  title?: string;
  link?: string;
  snippet?: string;
}

/** Wyszukuje w internecie; zwraca listę źródeł. Pusta lista, gdy wyszukiwanie wyłączone lub niedostępne. */
export async function searchWeb(query: string, signal: AbortSignal): Promise<WebSource[]> {
  if (!config.features.search) return [];
  const key = config.google.key();
  const engine = config.google.search.engineId;
  if (!key || !engine || !query.trim()) return [];

  const url = new URL(config.google.search.url);
  url.searchParams.set("key", key);
  url.searchParams.set("cx", engine);
  url.searchParams.set("q", query);
  url.searchParams.set("num", String(config.google.search.maxResults));
  url.searchParams.set("hl", config.google.search.language);

  const response = await fetch(url, { signal: signal });
  if (!response.ok) return [];
  const data = (await response.json()) as { items?: ResultItem[] };
  return (data.items ?? [])
    .slice(0, config.google.search.maxResults)
    .map((p) => ({ title: p.title ?? "", url: p.link ?? "", fragment: p.snippet ?? "" }))
    .filter((z) => z.url);
}
