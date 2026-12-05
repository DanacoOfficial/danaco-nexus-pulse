// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/server.ts
// Responsibility:   Process entry point: starts the accounts HTTP server and the periodic cleanup of expired data and limiter counters.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — uruchomienie usługi kont: nasłuch HTTP i okresowe czyszczenie danych.
import { buildApp } from "./app.js";
import { purgeExpired } from "./account-store.js";
import { config } from "./config.js";
import { loginLimiter, registerLimiter, writeLimiter } from "./request-context.js";

const app = await buildApp();

const purgeTimer = setInterval(() => {
  void purgeExpired().catch((e: unknown) => app.log.error({ err: e }, "czyszczenie danych"));
}, config.maintenance.sessionPurgeIntervalMs);
const limiterTimer = setInterval(() => {
  loginLimiter.sweep();
  registerLimiter.sweep();
  writeLimiter.sweep();
}, config.maintenance.limiterSweepIntervalMs);
purgeTimer.unref();
limiterTimer.unref();

app
  .listen({ host: config.http.host, port: config.http.port })
  .then(() => app.log.info(`Nexus Pulse konta: ${config.http.host}:${config.http.port}`))
  .catch((err) => {
    app.log.error(err);
    process.exit(1);
  });

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
