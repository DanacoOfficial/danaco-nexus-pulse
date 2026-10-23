// services/api — backend czasu rzeczywistego Nexus Pulse: HTTP (zdrowie, konfiguracja klienta) + WebSocket (rozmowa).
import Fastify from "fastify";
import { WebSocketServer, type WebSocket } from "ws";
import { wersja } from "@nexus-pulse/core";
import type { KomunikatKlienta, KonfiguracjaKlienta, OdpowiedzZdrowia } from "@nexus-pulse/contracts";
import { CONTRACT_VERSION } from "@nexus-pulse/contracts";
import { config } from "./config.js";
import { NexusSesja } from "./session.js";

const app = Fastify({ logger: true });

// CORS tylko dla źródeł z NEXUS_PULSE_CORS_ORIGINS (dev: aplikacja na innym porcie); w produkcji ten sam host przez Caddy.
app.addHook("onRequest", async (req, reply) => {
  const origin = req.headers.origin;
  if (origin && config.http.corsOrigins.includes(origin)) {
    reply.header("access-control-allow-origin", origin);
    reply.header("access-control-allow-headers", "content-type");
    if (req.method === "OPTIONS") return reply.code(204).send();
  }
});

app.get("/api/health", async (): Promise<OdpowiedzZdrowia> => ({
  status: "ok",
  wersja: wersja(),
  etap: config.stage,
}));

app.get("/api/kontrakt", async () => ({ wersjaKontraktu: CONTRACT_VERSION }));

// Publiczna konfiguracja klienta (bez sekretów): adres WebSocket i włączone funkcje. `tts.dostepny` mówi klientowi,
// czy czekać na dźwięk mowy, czy od razu poruszać ustami z tekstu odpowiedzi.
app.get("/api/config", async (): Promise<KonfiguracjaKlienta> => ({
  wsPath: config.http.wsPath,
  funkcje: {
    glos: config.funkcje.glos,
    tekst: config.funkcje.tekst,
    wyszukiwanie: config.funkcje.wyszukiwanie,
  },
  tts: {
    streaming: config.google.tts.streaming,
    probkowanie: config.google.tts.probkowanie,
    dostepny: config.funkcje.glos && Boolean(config.google.key()),
  },
}));

async function start(): Promise<void> {
  await app.listen({ host: config.http.host, port: config.http.port });

  const wss = new WebSocketServer({ server: app.server, path: config.http.wsPath });
  wss.on("connection", (gniazdo: WebSocket, zadanie) => {
    const sesja = new NexusSesja(gniazdo, zadanie.headers.cookie);
    gniazdo.on("error-log", (e: unknown) => app.log.error({ err: e }, "błąd sesji"));
    sesja.rozpocznij();
    gniazdo.on("message", (surowe) => {
      let komunikat: KomunikatKlienta;
      try {
        komunikat = JSON.parse(surowe.toString()) as KomunikatKlienta;
      } catch {
        return;
      }
      void sesja.obsluz(komunikat).catch((e) => app.log.error({ err: e }, "obsługa komunikatu"));
    });
    gniazdo.on("close", () => sesja.zamknij());
  });

  app.log.info(`Nexus Pulse API: HTTP ${config.http.host}:${config.http.port}, WebSocket ${config.http.wsPath}`);
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});
