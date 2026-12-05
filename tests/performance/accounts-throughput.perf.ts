// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/performance/accounts-throughput.perf.ts
// Responsibility:   Measures in-memory throughput of accounts routes and fails when a regression exceeds the set bound.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../services/accounts/src/app.js";

type TestApp = Awaited<ReturnType<typeof buildApp>>;

let app: TestApp;
const REQUESTS = 3000;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

/** Granice czasu są szerokie, bo test wykrywa regresję rzędu wielkości, a nie wahania maszyny. */
describe("wydajność API kont (aplikacja w pamięci)", () => {
  it("GET /api/health obsługuje 3000 żądań w mniej niż 15 s", async () => {
    const started = performance.now();
    for (let index = 0; index < REQUESTS; index += 1) {
      const response = await app.inject({ method: "GET", url: "/api/health" });
      if (response.statusCode !== 200) throw new Error(`nieoczekiwany status ${response.statusCode}`);
    }
    const seconds = (performance.now() - started) / 1000;
    console.info(`health: ${(REQUESTS / seconds).toFixed(0)} żądań/s`);
    expect(seconds).toBeLessThan(15);
  });

  it("GET /api/auth/me bez sesji obsługuje 3000 żądań w mniej niż 15 s", async () => {
    const started = performance.now();
    for (let index = 0; index < REQUESTS; index += 1) {
      const response = await app.inject({ method: "GET", url: "/api/auth/me" });
      if (response.statusCode !== 401) throw new Error(`nieoczekiwany status ${response.statusCode}`);
    }
    const seconds = (performance.now() - started) / 1000;
    console.info(`me bez sesji: ${(REQUESTS / seconds).toFixed(0)} żądań/s`);
    expect(seconds).toBeLessThan(15);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
