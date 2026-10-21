// services/api — backend czasu rzeczywistego Nexus Ziko (szkielet F0; tor głosowy i WebSocket w fazie F2).
// Uruchamia HTTP (zdrowie, konfiguracja klienta) i przygotowuje gniazdo WebSocket toru rozmowy.
import Fastify from "fastify";
import { env, liczbaEnv, etap, wersja } from "@nexus-ziko/core";
import type { OdpowiedzZdrowia } from "@nexus-ziko/contracts";
import { CONTRACT_VERSION } from "@nexus-ziko/contracts";

const app = Fastify({ logger: true });

app.get("/api/health", async (): Promise<OdpowiedzZdrowia> => ({
  status: "ok",
  wersja: wersja(),
  etap: etap(),
}));

app.get("/api/kontrakt", async () => ({ wersjaKontraktu: CONTRACT_VERSION }));

const host = env("NEXUS_ZIKO_API_HOST", "127.0.0.1");
const port = liczbaEnv("NEXUS_ZIKO_API_PORT", 8970);

app
  .listen({ host, port })
  .then((adres) => app.log.info(`Nexus Ziko API nasłuchuje na ${adres}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });
