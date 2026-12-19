import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";
import type { PlatformId } from "../../shared/types.js";
import { InboxIngestSchema, InboxUpdateSchema, InboxTriageSchema } from "../schemas.js";
import { parseBody } from "./http.js";

export function registerInboxRoutes(app: Hono, service: SocialPilotService): void {
  app.get("/api/inbox", (c) => {
    const platform = c.req.query("platform") as PlatformId | undefined;
    return c.json(service.listInboxComments({ platform }));
  });

  app.post("/api/inbox/ingest", async (c) => {
    const parsed = await parseBody(c, InboxIngestSchema, "comment payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    const comment = service.ingestComment(parsed.data);
    if (!comment) {
      return c.json({ skipped: true, reason: "self_authored" }, 200);
    }
    return c.json(comment, 201);
  });

  app.post("/api/inbox/triage-all", async (c) => {
    const parsed = await parseBody(c, InboxTriageSchema, "triage options", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(await service.triageAllPending({ autoExecuteL0: Boolean(parsed.data.autoExecuteL0) }));
  });

  app.post("/api/inbox/:id/triage", async (c) => {
    const parsed = await parseBody(c, InboxTriageSchema, "triage options", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(
        await service.triageComment(c.req.param("id"), {
          autoExecuteL0: Boolean(parsed.data.autoExecuteL0),
        })
      );
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.patch("/api/inbox/:id", async (c) => {
    const parsed = await parseBody(c, InboxUpdateSchema, "inbox patch");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.updateInboxComment(c.req.param("id"), parsed.data));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });
}
