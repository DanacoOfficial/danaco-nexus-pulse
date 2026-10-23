// services/accounts — uruchomienie usługi kont: nasłuch HTTP i okresowe czyszczenie danych.
import { buildApp } from "./app.js";
import { purgeExpired } from "./account-store.js";
import { config } from "./config.js";
import { loginLimiter, registerLimiter, writeLimiter } from "./request-context.js";

const HOUR_MS = 3_600_000;
const TEN_MINUTES_MS = 600_000;

const app = await buildApp();

const purgeTimer = setInterval(() => {
  void purgeExpired().catch((e: unknown) => app.log.error({ err: e }, "czyszczenie danych"));
}, HOUR_MS);
const limiterTimer = setInterval(() => {
  loginLimiter.sweep();
  registerLimiter.sweep();
  writeLimiter.sweep();
}, TEN_MINUTES_MS);
purgeTimer.unref();
limiterTimer.unref();

app
  .listen({ host: config.http.host, port: config.http.port })
  .then(() => app.log.info(`Nexus Pulse konta: ${config.http.host}:${config.http.port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
