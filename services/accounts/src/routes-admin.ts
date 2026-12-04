// services/accounts — trasy administratora: przegląd, lista kont, blokowanie, opinie, czyszczenie danych. Wymagają roli `admin`.
import type { FastifyInstance } from "fastify";
import * as store from "./account-store.js";
import { badRequest, clientIp, limitWrites, requireAdmin } from "./request-context.js";
import { cleanSearch, isUuid, parsePage } from "./validation.js";

export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/auth/admin/overview", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return reply;
    return reply.send({ overview: await store.adminOverview() });
  });

  app.get("/api/auth/admin/accounts", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return reply;
    const search = cleanSearch((req.query as { q?: unknown }).q);
    return reply.send(await store.adminListAccounts(parsePage(req.query), search));
  });

  for (const action of ["block", "unblock"] as const) {
    app.post<{ Params: { id: string } }>(`/api/auth/admin/accounts/:id/${action}`, async (req, reply) => {
      if (!(await requireAdmin(req, reply)) || !(await limitWrites(req, reply))) return reply;
      if (!isUuid(req.params.id)) return badRequest(reply, "niepoprawny_identyfikator");
      if (req.params.id === req.auth!.accountId) return badRequest(reply, "nie_mozna_zablokowac_siebie");
      const ok = await store.adminSetBlocked(req.params.id, action === "block");
      if (!ok) return reply.code(404).send({ blad: "nie_znaleziono" });
      await store.logEvent(req.auth!.accountId, `admin.account_${action}`, { target: req.params.id }, clientIp(req));
      return reply.send({ ok: true });
    });
  }

  app.get("/api/auth/admin/feedback", async (req, reply) => {
    if (!(await requireAdmin(req, reply))) return reply;
    return reply.send({ items: await store.adminListFeedback(parsePage(req.query)) });
  });

  app.post("/api/auth/admin/purge", async (req, reply) => {
    if (!(await requireAdmin(req, reply)) || !(await limitWrites(req, reply))) return reply;
    const removed = await store.purgeExpired();
    await store.logEvent(
      req.auth!.accountId,
      "admin.purge",
      removed as unknown as Record<string, unknown>,
      clientIp(req),
    );
    return reply.send({ removed });
  });
}
