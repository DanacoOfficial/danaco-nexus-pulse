// services/accounts — budowa aplikacji Fastify (bez nasłuchu), żeby testy mogły używać `app.inject`.
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import { version } from "@nexus-pulse/core";
import type { HealthResponse } from "@nexus-pulse/contracts";
import { config } from "./config.js";
import { registerAccountRoutes } from "./routes-account.js";
import { registerAdminRoutes } from "./routes-admin.js";
import { registerConversationRoutes } from "./routes-conversations.js";

export async function buildApp(options: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? true, bodyLimit: 256 * 1024, trustProxy: true });
  await app.register(cookie, { secret: config.session.secret() });

  // nagłówki bezpieczeństwa odpowiedzi API; dane konta nigdy nie trafiają do pamięci podręcznej
  app.addHook("onSend", async (_req, reply) => {
    reply.header("cache-control", "no-store");
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "same-origin");
  });

  app.get("/api/health", async (): Promise<HealthResponse> => ({
    status: "ok",
    version: version(),
    stage: config.stage,
  }));

  await registerAccountRoutes(app);
  await registerConversationRoutes(app);
  await registerAdminRoutes(app);
  return app;
}
