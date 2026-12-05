// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/integration/accounts-api.test.ts
// Responsibility:   In-memory tests of accounts routes that need no database: health, password check and request validation.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { HealthResponse } from "../../contracts/schemas/index.js";
import { buildApp } from "../../services/accounts/src/app.js";

type TestApp = Awaited<ReturnType<typeof buildApp>>;

let app: TestApp;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

describe("API kont: trasy niewymagające bazy danych", () => {
  it("GET /api/health zwraca stan, wersję i etap zgodnie z kontraktem", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    const body = response.json<HealthResponse>();
    expect(response.statusCode).toBe(200);
    expect(body.status).toBe("ok");
    expect(typeof body.version).toBe("string");
    expect(body.stage).toBe("staging");
  });

  it("POST /api/auth/password/check ocenia hasło słabe i mocne", async () => {
    const weak = await app.inject({ method: "POST", url: "/api/auth/password/check", payload: { password: "abc" } });
    expect(weak.statusCode).toBe(200);
    expect(weak.json<{ ok: boolean; problems: string[] }>().ok).toBe(false);

    const strong = await app.inject({
      method: "POST",
      url: "/api/auth/password/check",
      payload: { password: "Zielony-Rower-2026!x", email: "jan@example.pl" },
    });
    expect(strong.statusCode).toBe(200);
    expect(strong.json<{ ok: boolean }>().ok).toBe(true);
  });

  it("POST /api/auth/password/check wykrywa adres e-mail w haśle", async () => {
    const localPart = "jankowalski";
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/password/check",
      payload: { password: `${localPart}123`, email: `${localPart}@example.pl` },
    });
    expect(response.json<{ problems: string[] }>().problems).toContain("contains_email");
  });

  it("POST /api/auth/password/check bez hasła zwraca błąd missing_data", async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/password/check", payload: {} });
    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe("missing_data");
  });

  it("GET /api/auth/me bez sesji zwraca 401 unauthenticated", async () => {
    const response = await app.inject({ method: "GET", url: "/api/auth/me" });
    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe("unauthenticated");
  });

  it("POST /api/auth/register bez danych zwraca błąd missing_data", async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/register", payload: {} });
    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe("missing_data");
  });

  it("POST /api/auth/login bez hasła zwraca błąd missing_data", async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "a@b.pl" } });
    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe("missing_data");
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
