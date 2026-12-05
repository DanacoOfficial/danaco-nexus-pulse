// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/routes-account.ts
// Responsibility:   HTTP routes for registration, login, logout, profile, settings, password, sessions, audit events and usage.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// services/accounts — trasy konta: rejestracja, logowanie, profil, hasło, ustawienia, sesje, aktywność, zużycie, opinie.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createSession, deleteSession, login, register } from "./auth.js";
import * as store from "./account-store.js";
import { config } from "./config.js";
import { ask } from "./db.js";
import {
  badRequest,
  clientIp,
  limitWrites,
  loadAuth,
  loginLimiter,
  passwordCheckLimiter,
  registerLimiter,
  requireUser,
  sessionToken,
} from "./request-context.js";
import { checkPassword, maskEmail } from "./security.js";
import { cleanName, isRating, isUuid, parsePage } from "./validation.js";

function cookieOptions(): { httpOnly: true; sameSite: "lax"; secure: boolean; path: string; maxAge: number } {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: config.session.secure,
    path: "/",
    maxAge: config.session.ttlHours * 3600,
  };
}

interface Credentials {
  email?: unknown;
  name?: unknown;
  password?: unknown;
}

function body<T>(req: FastifyRequest): T {
  return (req.body ?? {}) as T;
}

async function startSession(req: FastifyRequest, reply: FastifyReply, accountId: string): Promise<string> {
  const token = await createSession(accountId);
  await store.annotateSession(token, req.headers["user-agent"], clientIp(req));
  await store.touchLogin(accountId);
  void reply.setCookie(config.session.cookieName, token, cookieOptions());
  return token;
}

export async function registerAccountRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/auth/register", async (req, reply) => {
    const { email, name, password } = body<Credentials>(req);
    if (typeof email !== "string" || typeof password !== "string" || !email || !password)
      return badRequest(reply, "missing_data");
    const ip = clientIp(req);
    const decision = registerLimiter.hit(ip);
    if (!decision.allowed) {
      return reply
        .code(429)
        .header("retry-after", String(Math.ceil(decision.retryAfterMs / 1000)))
        .send({ error: "too_many_requests" });
    }
    const report = checkPassword(password, email);
    if (!report.ok) {
      const code = report.problems.includes("too_short") ? "weak_password" : "weak_password";
      return badRequest(reply, code, { problems: report.problems });
    }
    try {
      const user = await register(email, cleanName(name), password);
      await startSession(req, reply, user.id);
      await store.logEvent(user.id, "account.registered", {}, ip);
      return reply.send({ user: user });
    } catch (e) {
      return badRequest(reply, (e as Error).message);
    }
  });

  app.post("/api/auth/login", async (req, reply) => {
    const { email, password } = body<Credentials>(req);
    if (typeof email !== "string" || typeof password !== "string" || !email || !password)
      return badRequest(reply, "missing_data");
    const ip = clientIp(req);
    const key = `${ip}|${email.trim().toLowerCase()}`;
    const decision = loginLimiter.hit(key);
    if (!decision.allowed) {
      await store.logEvent(null, "login.rate_limited", { email: maskEmail(email) }, ip);
      return reply
        .code(429)
        .header("retry-after", String(Math.ceil(decision.retryAfterMs / 1000)))
        .send({ error: "too_many_attempts" });
    }
    try {
      const user = await login(email, password);
      const blocked = await ask<{ blocked: boolean }>("select blocked from accounts where id = $1", [user.id]);
      if (blocked.rows[0]?.blocked) {
        await store.logEvent(user.id, "login.blocked", {}, ip);
        return reply.code(403).send({ error: "account_blocked" });
      }
      loginLimiter.reset(key);
      await startSession(req, reply, user.id);
      await store.logEvent(user.id, "login.ok", {}, ip);
      return reply.send({ user: user });
    } catch {
      await store.logEvent(null, "login.failed", { email: maskEmail(email) }, ip);
      return reply.code(401).send({ error: "invalid_credentials" });
    }
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const auth = await loadAuth(sessionToken(req));
    await deleteSession(sessionToken(req));
    if (auth) await store.logEvent(auth.accountId, "logout", {}, clientIp(req));
    return reply.clearCookie(config.session.cookieName, { path: "/" }).send({ ok: true });
  });

  app.get("/api/auth/me", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    const profile = await store.getProfile(req.auth!.accountId);
    if (!profile) return reply.code(401).send({ error: "unauthenticated" });
    const settings = await store.loadSettings(profile.id);
    return reply.send({ user: profile, settings });
  });

  app.post("/api/auth/password/check", async (req, reply) => {
    const decision = passwordCheckLimiter.hit(clientIp(req));
    if (!decision.allowed) return reply.code(429).send({ error: "too_many_requests" });
    const { password, email } = body<{ password?: unknown; email?: unknown }>(req);
    if (typeof password !== "string") return badRequest(reply, "missing_data");
    return reply.send(checkPassword(password, typeof email === "string" ? email : ""));
  });

  app.patch("/api/auth/profile", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const name = await store.updateName(req.auth!.accountId, String(body<{ name?: unknown }>(req).name ?? ""));
    if (!name) return badRequest(reply, "invalid_name");
    await store.logEvent(req.auth!.accountId, "profile.name_changed", {}, clientIp(req));
    return reply.send({ name });
  });

  app.post("/api/auth/password", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const { current, next } = body<{ current?: unknown; next?: unknown }>(req);
    if (typeof current !== "string" || typeof next !== "string") return badRequest(reply, "missing_data");
    const result = await store.changePassword(req.auth!.accountId, current, next, req.auth!.token);
    if (!result.ok) {
      await store.logEvent(req.auth!.accountId, "password.change_failed", { reason: result.error }, clientIp(req));
      return result.error === "wrong_password"
        ? reply.code(403).send({ error: "wrong_password" })
        : badRequest(reply, "weak_password", { problems: result.report?.problems ?? [] });
    }
    await store.logEvent(req.auth!.accountId, "password.changed", {}, clientIp(req));
    return reply.send({ ok: true });
  });

  app.delete("/api/auth/account", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const password = body<{ password?: unknown }>(req).password;
    if (typeof password !== "string") return badRequest(reply, "missing_data");
    const ok = await store.deleteAccount(req.auth!.accountId, password);
    if (!ok) return reply.code(403).send({ error: "wrong_password" });
    return reply.clearCookie(config.session.cookieName, { path: "/" }).send({ ok: true });
  });

  app.get("/api/auth/settings", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    return reply.send({ settings: await store.loadSettings(req.auth!.accountId) });
  });

  const saveSettings = async (req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const { settings, changed } = await store.saveSettings(req.auth!.accountId, req.body);
    if (changed.length > 0)
      await store.logEvent(req.auth!.accountId, "settings.changed", { keys: changed }, clientIp(req));
    return reply.send({ settings, changed });
  };
  app.put("/api/auth/settings", saveSettings);
  app.patch("/api/auth/settings", saveSettings);

  app.post("/api/auth/settings/reset", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const settings = await store.resetSettings(req.auth!.accountId);
    await store.logEvent(req.auth!.accountId, "settings.reset", {}, clientIp(req));
    return reply.send({ settings });
  });

  app.get("/api/auth/sessions", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    return reply.send({ sessions: await store.listSessions(req.auth!.accountId, req.auth!.token) });
  });

  app.post("/api/auth/sessions/revoke-others", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const revoked = await store.revokeOtherSessions(req.auth!.accountId, req.auth!.token);
    await store.logEvent(req.auth!.accountId, "sessions.revoked_others", { count: revoked }, clientIp(req));
    return reply.send({ revoked });
  });

  app.delete<{ Params: { id: string } }>("/api/auth/sessions/:id", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    if (!/^[0-9a-f]{12}$/.test(req.params.id)) return badRequest(reply, "invalid_id");
    const ok = await store.revokeSession(req.auth!.accountId, req.params.id, req.auth!.token);
    return ok ? reply.send({ ok: true }) : reply.code(404).send({ error: "not_found" });
  });

  app.get("/api/auth/activity", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    return reply.send({ events: await store.listEvents(req.auth!.accountId, parsePage(req.query)) });
  });

  app.get("/api/auth/usage", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    const days = Number((req.query as { days?: string }).days ?? config.limits.usageDefaultDays);
    return reply.send({
      days: await store.usageForDays(
        req.auth!.accountId,
        Number.isFinite(days) ? days : config.limits.usageDefaultDays,
      ),
      overview: await store.accountOverview(req.auth!.accountId),
    });
  });

  app.post("/api/auth/feedback", async (req, reply) => {
    const auth = await loadAuth(sessionToken(req));
    if (auth) req.auth = auth;
    if (!(await limitWrites(req, reply))) return reply;
    const input = body<{ rating?: unknown; comment?: unknown; conversationId?: unknown; messageId?: unknown }>(req);
    if (!isRating(input.rating)) return badRequest(reply, "invalid_rating");
    if (input.conversationId !== undefined && !isUuid(input.conversationId)) return badRequest(reply, "invalid_id");
    if (input.messageId !== undefined && !isUuid(input.messageId)) return badRequest(reply, "invalid_id");
    const id = await store.addFeedback(auth?.accountId ?? null, {
      rating: input.rating,
      comment: input.comment,
      conversationId: input.conversationId as string | undefined,
      messageId: input.messageId as string | undefined,
    });
    return reply.code(201).send({ id });
  });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
