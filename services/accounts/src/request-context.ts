// services/accounts — kontekst żądania: uwierzytelnienie sesją z ciasteczka, role, adres klienta, ograniczniki liczby żądań.
import type { FastifyReply, FastifyRequest } from "fastify";
import { config } from "./config.js";
import { zapytaj } from "./db.js";
import { SlidingWindowLimiter } from "./security.js";

export interface AuthContext {
  token: string;
  accountId: string;
  email: string;
  name: string;
  role: "user" | "admin";
}

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

export const loginLimiter = new SlidingWindowLimiter(
  config.limits.loginPerWindow,
  config.limits.loginWindowMinutes * 60_000,
);
export const registerLimiter = new SlidingWindowLimiter(config.limits.registerPerHour, 3_600_000);
export const writeLimiter = new SlidingWindowLimiter(config.limits.writesPerMinute, 60_000);
export const passwordCheckLimiter = new SlidingWindowLimiter(60, 60_000);

export function clientIp(req: FastifyRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(",")[0]?.trim();
  return first || req.ip || "";
}

export function sessionToken(req: FastifyRequest): string | undefined {
  return req.cookies[config.sesja.nazwaCiasteczka];
}

interface AuthRow {
  id: string;
  email: string;
  nazwa: string;
  rola: "user" | "admin";
  zablokowane: boolean;
}

/** Konto z ważnej sesji; zablokowane konto i wygasła sesja dają null. */
export async function loadAuth(token: string | undefined): Promise<AuthContext | null> {
  if (!token) return null;
  const result = await zapytaj<AuthRow>(
    `select k.id, k.email, k.nazwa, k.rola, k.zablokowane
     from sesje s join konta k on k.id = s.konto_id
     where s.token = $1 and s.wygasa > now()`,
    [token],
  );
  const row = result.rows[0];
  if (!row || row.zablokowane) return null;
  let role = row.rola;
  if (role !== "admin" && config.admin.emails.includes(row.email)) {
    await zapytaj("update konta set rola = 'admin' where id = $1", [row.id]);
    role = "admin";
  }
  return { token, accountId: row.id, email: row.email, name: row.nazwa, role };
}

/** Guard trasy: wymaga zalogowania; ustawia `req.auth`. Zwraca false po wysłaniu odpowiedzi 401. */
export async function requireUser(req: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  const auth = await loadAuth(sessionToken(req));
  if (!auth) {
    await reply.code(401).send({ blad: "niezalogowany" });
    return false;
  }
  req.auth = auth;
  return true;
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  if (!(await requireUser(req, reply))) return false;
  if (req.auth?.role !== "admin") {
    await reply.code(403).send({ blad: "brak_uprawnien" });
    return false;
  }
  return true;
}

/** Ogranicznik zapisów na konto: zwraca false po wysłaniu odpowiedzi 429. */
export async function limitWrites(req: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  const key = req.auth?.accountId ?? clientIp(req);
  const decision = writeLimiter.hit(key);
  if (decision.allowed) return true;
  await reply
    .code(429)
    .header("retry-after", String(Math.ceil(decision.retryAfterMs / 1000)))
    .send({ blad: "za_duzo_zadan" });
  return false;
}

/** Odpowiedź z ujednoliconym błędem walidacji. */
export function badRequest(reply: FastifyReply, code: string, extra: Record<string, unknown> = {}): FastifyReply {
  return reply.code(400).send({ blad: code, ...extra });
}
