import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";
import type { PlatformId } from "../../shared/types.js";
import { PromoRequestSchema, DraftCreateSchema, DraftUpdateSchema } from "../schemas.js";
import { parseBody } from "./http.js";

export function registerDraftsRoutes(app: Hono, service: SocialPilotService): void {
  app.post("/api/promo/generate", async (c) => {
    const parsed = await parseBody(c, PromoRequestSchema, "promo input");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    for (const platform of parsed.data.targetPlatforms) {
      const id = parsed.data.accountByPlatform?.[platform];
      if (id && service.store.accounts.get(id)?.platform !== platform) return c.json({ error: "Selected account is unavailable." }, 400);
    }
    const result = await service.generatePromoDrafts({
      ...parsed.data,
      url: parsed.data.url || undefined,
    });
    return c.json(result, 201);
  });

  app.get("/api/drafts", (c) => {
    const platform = c.req.query("platform") as PlatformId | undefined;
    return c.json(service.listDrafts(platform));
  });

  app.post("/api/drafts", async (c) => {
    const parsed = await parseBody(c, DraftCreateSchema, "draft payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    if (parsed.data.accountId && service.store.accounts.get(parsed.data.accountId)?.platform !== parsed.data.platform) {
      return c.json({ error: "Selected account is unavailable." }, 400);
    }
    return c.json(service.createDraft(parsed.data), 201);
  });

  app.patch("/api/drafts/:id", async (c) => {
    const parsed = await parseBody(c, DraftUpdateSchema, "draft patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updateDraft(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.delete("/api/drafts/:id", (c) => {
    try {
      return c.json(service.deleteDraft(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/drafts/:id/resubmit", (c) => {
    try {
      return c.json(service.resubmitDraft(c.req.param("id")));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });
}
