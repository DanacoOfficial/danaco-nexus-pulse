// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/api/src/server.ts
// Responsibility:   Process entry point: HTTP routes (health, contract, client config) and the WebSocket server that creates one session per connection.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/api — backend czasu rzeczywistego Nexus Pulse: HTTP (zdrowie, konfiguracja klienta) + WebSocket (rozmowa).
import Fastify from "fastify";
import { WebSocketServer, type WebSocket } from "ws";
import type { ClientMessage, ClientConfig, HealthResponse } from "@nexus-pulse/contracts";
import { CONTRACT_VERSION } from "@nexus-pulse/contracts";
import { config } from "./config.js";
import { NexusSession } from "./session.js";

const app = Fastify({ logger: true });

// CORS obejmuje tylko źródła z DANACO_NEXUS_PULSE_CORS_ORIGINS (dev: aplikacja na innym porcie); w produkcji obowiązuje ten sam host przez Caddy.
app.addHook("onRequest", async (req, reply) => {
  const origin = req.headers.origin;
  if (origin && config.http.corsOrigins.includes(origin)) {
    reply.header("access-control-allow-origin", origin);
    reply.header("access-control-allow-headers", "content-type");
    if (req.method === "OPTIONS") return reply.code(204).send();
  }
});

app.get("/api/health", async (): Promise<HealthResponse> => ({
  status: "ok",
  version: config.version,
  stage: config.stage,
}));

app.get("/api/contract", async () => ({ contractVersion: CONTRACT_VERSION }));

// Publiczna konfiguracja klienta (bez sekretów) zawiera adres WebSocket i włączone funkcje. `tts.available` mówi klientowi,
// czy czekać na dźwięk mowy, czy od razu poruszać ustami z tekstu odpowiedzi.
app.get("/api/config", async (): Promise<ClientConfig> => ({
  wsPath: config.http.wsPath,
  features: {
    voice: config.features.voice,
    text: config.features.text,
    search: config.features.search,
  },
  limits: { maxTextLength: config.limits.maxTextLength },
  stt: { sampleRate: config.google.stt.sampleRate },
  tts: {
    streaming: config.google.tts.streaming,
    sampleRate: config.google.tts.sampleRate,
    available: config.features.voice && Boolean(config.google.key()),
  },
}));

async function start(): Promise<void> {
  await app.listen({ host: config.http.host, port: config.http.port });

  const wss = new WebSocketServer({
    server: app.server,
    path: config.http.wsPath,
    maxPayload: config.http.wsMaxPayloadBytes,
  });
  wss.on("connection", (socket: WebSocket, request) => {
    const session = new NexusSession(socket, request.headers.cookie);
    socket.on("error-log", (e: unknown) => app.log.error({ err: e }, "błąd sesji"));
    session.start();
    socket.on("message", (raw) => {
      let message: ClientMessage;
      try {
        message = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }
      void session.handle(message).catch((e) => app.log.error({ err: e }, "obsługa komunikatu"));
    });
    socket.on("close", () => session.close());
  });

  app.log.info(`Nexus Pulse API: HTTP ${config.http.host}:${config.http.port}, WebSocket ${config.http.wsPath}`);
}

start().catch((err) => {
  app.log.error(err);
  process.exit(1);
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
