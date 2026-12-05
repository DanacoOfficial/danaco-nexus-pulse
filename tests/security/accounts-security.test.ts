// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tests/security/accounts-security.test.ts
// Responsibility:   Checks that protected routes return 401 without a session, security headers, body size limit, rate limits and neutral 404 replies.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../../services/accounts/src/app.js";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type TestApp = Awaited<ReturnType<typeof buildApp>>;

let app: TestApp;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

/** Każda z tych tras wymaga sesji użytkownika i bez ciasteczka sesji zwraca 401, zanim dotknie bazy danych. */
const PROTECTED_USER_ROUTES: ReadonlyArray<readonly [Method, string]> = [
  ["GET", "/api/auth/me"],
  ["PATCH", "/api/auth/profile"],
  ["POST", "/api/auth/password"],
  ["DELETE", "/api/auth/account"],
  ["GET", "/api/auth/settings"],
  ["PUT", "/api/auth/settings"],
  ["PATCH", "/api/auth/settings"],
  ["POST", "/api/auth/settings/reset"],
  ["GET", "/api/auth/sessions"],
  ["POST", "/api/auth/sessions/revoke-others"],
  ["GET", "/api/auth/activity"],
  ["GET", "/api/auth/usage"],
  ["GET", "/api/auth/conversations"],
  ["POST", "/api/auth/conversations"],
  ["DELETE", "/api/auth/conversations"],
  ["GET", "/api/auth/search"],
  ["GET", "/api/auth/export"],
  ["GET", "/api/auth/admin/overview"],
  ["GET", "/api/auth/admin/accounts"],
  ["GET", "/api/auth/admin/feedback"],
  ["POST", "/api/auth/admin/purge"],
];

describe("bezpieczeństwo API kont", () => {
  it.each(PROTECTED_USER_ROUTES)("%s %s bez sesji zwraca 401", async (method, url) => {
    const withBody = method !== "GET" && method !== "DELETE";
    const response = await app.inject({ method, url, ...(withBody ? { payload: {} } : {}) });
    expect(response.statusCode).toBe(401);
    expect(response.json<{ error: string }>().error).toBe("unauthenticated");
  });

  it("anonimowa opinia z niepoprawną oceną jest odrzucana kodem 400 invalid_rating", async () => {
    const response = await app.inject({ method: "POST", url: "/api/auth/feedback", payload: { rating: 7 } });
    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe("invalid_rating");
  });

  it("odpowiedzi API mają nagłówki bezpieczeństwa i zakaz pamięci podręcznej", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBe("same-origin");
  });

  it("żądanie większe niż limit 256 KiB jest odrzucane kodem 413", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/password/check",
      payload: { password: "x".repeat(300 * 1024) },
    });
    expect(response.statusCode).toBe(413);
  });

  it("nieistniejąca trasa nie ujawnia szczegółów implementacji", async () => {
    const response = await app.inject({ method: "GET", url: "/api/auth/nope" });
    expect(response.statusCode).toBe(404);
    expect(response.body).not.toMatch(/stack|node_modules|\.ts:/i);
  });

  it("sprawdzanie hasła jest ograniczane po 60 żądaniach na minutę z jednego adresu", async () => {
    let limited = 0;
    for (let index = 0; index < 70; index += 1) {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/password/check",
        payload: { password: "Aa1!aaaaaaaaaa" },
      });
      if (response.statusCode === 429) {
        limited += 1;
        expect(response.json<{ error: string }>().error).toBe("too_many_requests");
      }
    }
    expect(limited).toBeGreaterThan(0);
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
