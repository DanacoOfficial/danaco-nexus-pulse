// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/accounts/src/routes-conversations.ts
// Responsibility:   HTTP routes for conversations and feedback of the signed-in account: list, create, read, append, rename, delete, search and export.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

// services/accounts — trasy rozmów: lista, szczegóły, zapis wiadomości, zmiana nazwy, przypięcie, archiwum, usuwanie, wyszukiwanie, eksport.
import type { FastifyInstance } from "fastify";
import * as conversations from "./conversations.js";
import * as store from "./account-store.js";
import { config } from "./config.js";
import { ask } from "./db.js";
import { exportFileName, isExportFormat, renderExport } from "./exporters.js";
import { badRequest, clientIp, limitWrites, requireUser } from "./request-context.js";
import { cleanSearch, cleanTitle, isMessageRole, isUuid, parsePage } from "./validation.js";

interface IdParams {
  id: string;
}

export async function registerConversationRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/auth/conversations", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    const query = req.query as { q?: unknown; archived?: unknown };
    const result = await conversations.listConversations(req.auth!.accountId, {
      search: cleanSearch(query.q),
      archived: query.archived === "1" || query.archived === "true",
      page: parsePage(req.query),
    });
    return reply.send(result);
  });

  app.post("/api/auth/conversations", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const count = await zapytar(req.auth!.accountId);
    if (count >= config.limits.maxConversationsPerAccount) return reply.code(409).send({ error: "conversation_limit" });
    const input = (req.body ?? {}) as { title?: unknown; mode?: unknown };
    const created = await conversations.createConversation(req.auth!.accountId, {
      title: typeof input.title === "string" ? cleanTitle(input.title) : undefined,
      mode: input.mode === "voice" ? "voice" : "text",
    });
    return reply.code(201).send({ conversation: created });
  });

  app.get<{ Params: IdParams }>("/api/auth/conversations/:id", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    if (!isUuid(req.params.id)) return badRequest(reply, "invalid_id");
    const detail = await conversations.getConversation(req.auth!.accountId, req.params.id);
    return detail ? reply.send({ conversation: detail }) : reply.code(404).send({ error: "not_found" });
  });

  app.post<{ Params: IdParams }>("/api/auth/conversations/:id/messages", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    if (!isUuid(req.params.id)) return badRequest(reply, "invalid_id");
    const input = (req.body ?? {}) as { role?: unknown; text?: unknown; sources?: unknown };
    if (!isMessageRole(input.role) || typeof input.text !== "string") return badRequest(reply, "missing_data");
    const message = await conversations.addMessage(req.auth!.accountId, req.params.id, {
      role: input.role,
      text: input.text,
      sources: input.sources,
    });
    if (!message) return reply.code(404).send({ error: "not_found" });
    const sourceCount = message.sources.length;
    await store.addUsage(req.auth!.accountId, { messages: 1, searches: sourceCount > 0 ? 1 : 0 });
    return reply.code(201).send({ message });
  });

  app.patch<{ Params: IdParams }>("/api/auth/conversations/:id", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    if (!isUuid(req.params.id)) return badRequest(reply, "invalid_id");
    const input = (req.body ?? {}) as { title?: unknown; pinned?: unknown; archived?: unknown };
    const accountId = req.auth!.accountId;
    let touched = false;
    if (typeof input.title === "string")
      touched = (await conversations.renameConversation(accountId, req.params.id, input.title)) || touched;
    if (typeof input.pinned === "boolean")
      touched = (await conversations.setPinned(accountId, req.params.id, input.pinned)) || touched;
    if (typeof input.archived === "boolean")
      touched = (await conversations.setArchived(accountId, req.params.id, input.archived)) || touched;
    if (!touched) return reply.code(404).send({ error: "not_found" });
    const summary = await conversations.getConversationSummary(accountId, req.params.id);
    return reply.send({ conversation: summary });
  });

  app.delete<{ Params: IdParams }>("/api/auth/conversations/:id", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    if (!isUuid(req.params.id)) return badRequest(reply, "invalid_id");
    const ok = await conversations.deleteConversation(req.auth!.accountId, req.params.id);
    if (ok) await store.logEvent(req.auth!.accountId, "conversation.deleted", {}, clientIp(req));
    return ok ? reply.send({ ok: true }) : reply.code(404).send({ error: "not_found" });
  });

  app.delete("/api/auth/conversations", async (req, reply) => {
    if (!(await requireUser(req, reply)) || !(await limitWrites(req, reply))) return reply;
    if ((req.query as { confirm?: unknown }).confirm !== "yes") return badRequest(reply, "confirmation_required");
    const removed = await conversations.deleteAllConversations(req.auth!.accountId);
    await store.logEvent(req.auth!.accountId, "conversations.deleted_all", { count: removed }, clientIp(req));
    return reply.send({ removed });
  });

  app.get("/api/auth/search", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    const search = cleanSearch((req.query as { q?: unknown }).q);
    if (search.length < 2) return badRequest(reply, "query_too_short");
    return reply.send({ hits: await conversations.searchMessages(req.auth!.accountId, search, parsePage(req.query)) });
  });

  app.get<{ Params: IdParams }>("/api/auth/conversations/:id/export", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    if (!isUuid(req.params.id)) return badRequest(reply, "invalid_id");
    const format = (req.query as { format?: unknown }).format ?? "markdown";
    if (!isExportFormat(format)) return badRequest(reply, "invalid_format");
    const exported = await conversations.buildExport(req.auth!.accountId, req.params.id);
    if (!exported) return reply.code(404).send({ error: "not_found" });
    const rendered = renderExport(exported, format);
    return reply
      .header("content-type", rendered.contentType)
      .header("content-disposition", `attachment; filename="${exportFileName(exported.title, rendered.extension)}"`)
      .send(rendered.body);
  });

  app.get("/api/auth/export", async (req, reply) => {
    if (!(await requireUser(req, reply))) return reply;
    const all = await conversations.exportAllConversations(req.auth!.accountId);
    const profile = await store.getProfile(req.auth!.accountId);
    const settings = await store.loadSettings(req.auth!.accountId);
    await store.logEvent(req.auth!.accountId, "data.exported", { conversations: all.length }, clientIp(req));
    return reply
      .header("content-type", "application/json; charset=utf-8")
      .header("content-disposition", 'attachment; filename="nexus-pulse-data.json"')
      .send(
        JSON.stringify(
          {
            format: "nexus-pulse-export",
            version: 1,
            exportedAt: new Date().toISOString(),
            account: profile,
            settings,
            conversations: all,
          },
          null,
          2,
        ),
      );
  });
}

async function zapytar(accountId: string): Promise<number> {
  const result = await ask<{ count: string }>("select count(*) from conversations where account_id = $1", [accountId]);
  return Number(result.rows[0]?.count ?? 0);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
