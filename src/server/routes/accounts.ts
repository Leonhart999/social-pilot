import type { Hono } from "hono";
import { z } from "zod";
import type { SocialPilotService } from "../../core/service.js";
import { AccountUpsertSchema } from "../schemas.js";
import { parseBody } from "./http.js";

export function registerAccountsRoutes(app: Hono, service: SocialPilotService): void {
  app.get("/api/accounts", (c) => c.json(service.listAccounts()));

  app.post("/api/accounts", async (c) => {
    const parsed = await parseBody(c, AccountUpsertSchema, "account payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(service.upsertAccount(parsed.data), 201);
  });

  app.post("/api/accounts/verify-all", async (c) => c.json(await service.verifyAllAccounts()));

  app.delete("/api/accounts/:id", (c) => {
    try {
      return c.json(service.deleteAccount(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/verify", async (c) => {
    try {
      return c.json(await service.verifyAccount(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/embedded-auth", async (c) => {
    const parsed = await parseBody(
      c,
      z.object({
        loggedIn: z.boolean(),
        handle: z.string().nullable().optional(),
      }),
      "embedded auth payload"
    );
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.reportEmbeddedAuth(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/sync-comments", async (c) => {
    try {
      const result = await service.syncCommentsForAccount(c.req.param("id"));
      return c.json(result, result.error ? 422 : 200);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });
}
