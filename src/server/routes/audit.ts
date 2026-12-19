import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";

export function registerAuditRoutes(app: Hono, service: SocialPilotService): void {
  app.get("/api/audit", (c) => {
    const raw = c.req.query("limit");
    if (raw === undefined || raw === "") {
      return c.json(service.listAuditLogs(100));
    }
    const parsed = Number(raw);
    const limit = Number.isFinite(parsed) ? Math.min(Math.max(Math.floor(parsed), 0), 1000) : 100;
    return c.json(service.listAuditLogs(limit));
  });
}
