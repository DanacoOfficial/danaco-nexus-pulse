// services/accounts — HTTP konta i logowanie Nexus Ziko. Sesja jako ciasteczko httpOnly z tokenem w PostgreSQL.
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import { wersja } from "@nexus-ziko/core";
import type { OdpowiedzZdrowia } from "@nexus-ziko/contracts";
import { config } from "./config.js";
import { usunSesje, utworzSesje, uzytkownikZSesji, zaloguj, zarejestruj } from "./auth.js";

const app = Fastify({ logger: true });
await app.register(cookie, { secret: config.sesja.sekret() });

const opcjeCiasteczka = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: config.sesja.bezpieczne,
  path: "/",
  maxAge: config.sesja.ttlGodziny * 3600,
};

app.get("/api/health", async (): Promise<OdpowiedzZdrowia> => ({
  status: "ok",
  wersja: wersja(),
  etap: config.stage,
}));

app.post("/api/auth/register", async (req, reply) => {
  const { email, nazwa, haslo } = (req.body ?? {}) as { email?: string; nazwa?: string; haslo?: string };
  if (!email || !haslo) return reply.code(400).send({ blad: "brak_danych" });
  try {
    const uzytkownik = await zarejestruj(email, nazwa ?? "", haslo);
    const token = await utworzSesje(uzytkownik.id);
    return reply.setCookie(config.sesja.nazwaCiasteczka, token, opcjeCiasteczka).send({ uzytkownik });
  } catch (e) {
    return reply.code(400).send({ blad: (e as Error).message });
  }
});

app.post("/api/auth/login", async (req, reply) => {
  const { email, haslo } = (req.body ?? {}) as { email?: string; haslo?: string };
  if (!email || !haslo) return reply.code(400).send({ blad: "brak_danych" });
  try {
    const uzytkownik = await zaloguj(email, haslo);
    const token = await utworzSesje(uzytkownik.id);
    return reply.setCookie(config.sesja.nazwaCiasteczka, token, opcjeCiasteczka).send({ uzytkownik });
  } catch {
    return reply.code(401).send({ blad: "zle_dane" });
  }
});

app.post("/api/auth/logout", async (req, reply) => {
  await usunSesje(req.cookies[config.sesja.nazwaCiasteczka]);
  return reply.clearCookie(config.sesja.nazwaCiasteczka, { path: "/" }).send({ ok: true });
});

app.get("/api/auth/me", async (req, reply) => {
  const uzytkownik = await uzytkownikZSesji(req.cookies[config.sesja.nazwaCiasteczka]);
  if (!uzytkownik) return reply.code(401).send({ blad: "niezalogowany" });
  return reply.send({ uzytkownik });
});

app
  .listen({ host: config.http.host, port: config.http.port })
  .then(() => app.log.info(`Nexus Ziko konta: ${config.http.host}:${config.http.port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
