// services/accounts — pula połączeń PostgreSQL. Dane kont i sesji; schemat w databases/postgresql.
import pg from "pg";
import { config } from "./config.js";

export const pula = new pg.Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.nazwa,
  user: config.db.uzytkownik,
  password: config.db.haslo() || undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
});

export async function zapytaj<T extends pg.QueryResultRow = pg.QueryResultRow>(
  tekst: string,
  parametry: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return pula.query<T>(tekst, parametry);
}
