// Pula połączeń PostgreSQL usługi accounts przechowuje dane kont i sesji. Schemat tworzą migracje z katalogu databases/migrations.
import pg from "pg";
import { config } from "./config.js";

export const pool = new pg.Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.name,
  user: config.db.user,
  password: config.db.password() || undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
});

export async function ask<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T>> {
  return pool.query<T>(text, params);
}
