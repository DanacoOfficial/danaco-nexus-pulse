// services/accounts — konta i logowanie Nexus Ziko (szkielet F0; rejestracja, sesje i konta w fazie F3).
// Wydzielalny moduł: docelowo własna jednostka danaco-nexus-ziko-auth na osobnym koncie.
import Fastify from "fastify";
import { env, liczbaEnv, etap, wersja } from "@nexus-ziko/core";
import type { OdpowiedzZdrowia } from "@nexus-ziko/contracts";

const app = Fastify({ logger: true });

app.get("/api/health", async (): Promise<OdpowiedzZdrowia> => ({
  status: "ok",
  wersja: wersja(),
  etap: etap(),
}));

const host = env("NEXUS_ZIKO_ACCOUNTS_HOST", "127.0.0.1");
const port = liczbaEnv("NEXUS_ZIKO_ACCOUNTS_PORT", 8971);

app
  .listen({ host, port })
  .then((adres) => app.log.info(`Nexus Ziko konta nasłuchują na ${adres}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
