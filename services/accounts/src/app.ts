// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/app.ts
// Responsibility:   Builds the accounts HTTP application (Fastify): cookies, security headers, health route and route registration; used by the server and tests.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — budowa aplikacji Fastify (bez nasłuchu), żeby testy mogły używać `app.inject`.
import Fastify, { type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import type { HealthResponse } from "@nexus-pulse/contracts";
import { config } from "./config.js";
import { registerAccountRoutes } from "./routes-account.js";
import { registerAdminRoutes } from "./routes-admin.js";
import { registerConversationRoutes } from "./routes-conversations.js";

export async function buildApp(options: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? true, bodyLimit: config.http.bodyLimitBytes, trustProxy: true });
  await app.register(cookie, { secret: config.session.secret() });

  // nagłówki bezpieczeństwa odpowiedzi API; dane konta nigdy nie trafiają do pamięci podręcznej
  app.addHook("onSend", async (_req, reply) => {
    reply.header("cache-control", "no-store");
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "same-origin");
  });

  app.get("/api/health", async (): Promise<HealthResponse> => ({
    status: "ok",
    version: config.version,
    stage: config.stage,
  }));

  await registerAccountRoutes(app);
  await registerConversationRoutes(app);
  await registerAdminRoutes(app);
  return app;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
