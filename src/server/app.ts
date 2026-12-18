import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import type { SocialPilotService } from "../core/service.js";
import { ALL_PLATFORMS, PLATFORM_RULES } from "../shared/platform-rules.js";
import type { PlatformId } from "../shared/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS as [PlatformId, ...PlatformId[]]);

const PromoRequestSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  url: z.string().url().optional().or(z.literal("")),
  rawContent: z.string().optional(),
  highlights: z.array(z.string()).optional(),
  mediaPaths: z.array(z.string()).optional(),
  targetPlatforms: z.array(PlatformEnum).min(1),
  personaId: z.string().optional(),
});

const AccountUpsertSchema = z.object({
  id: z.string().optional(),
  platform: PlatformEnum,
  handle: z.string().min(1),
  displayName: z.string().min(1),
  channel: z.enum(["official_api", "browser_bridge"]).optional(),
  configJson: z.record(z.unknown()).optional(),
});

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

export function createApp(service: SocialPilotService, webDistDir?: string): Hono {
  const app = new Hono();

  app.use("/api/*", cors());

  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "social-pilot",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
    })
  );

  app.get("/api/dashboard", (c) => c.json(service.getDashboardSummary()));

  app.get("/api/platforms", (c) => c.json(Object.values(PLATFORM_RULES)));

  app.get("/api/bridge/status", (c) => c.json(service.bridgeHub.getStatus()));

  // Accounts
  app.get("/api/accounts", (c) => c.json(service.listAccounts()));

  app.post("/api/accounts", async (c) => {
    const body = await c.req.json();
    const parsed = AccountUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Invalid account payload", issues: parsed.error.issues }, 400);
    }
    const account = service.upsertAccount(parsed.data);
    return c.json(account, 201);
  });

  app.post("/api/accounts/:id/verify", async (c) => {
    try {
      const result = await service.verifyAccount(c.req.param("id"));
      return c.json(result);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/accounts/:id/sync-comments", async (c) => {
    try {
      const result = await service.syncCommentsForAccount(c.req.param("id"));
      return c.json(result);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Personas
  app.get("/api/personas", (c) => c.json(service.listPersonas()));

  app.patch("/api/personas/:id", async (c) => {
    try {
      const patch = await c.req.json();
      const updated = service.updatePersona(c.req.param("id"), patch);
      return c.json(updated);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Work-to-Promo & Drafts
  app.post("/api/promo/generate", async (c) => {
    const body = await c.req.json();
    const parsed = PromoRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Invalid promo input", issues: parsed.error.issues }, 400);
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

  app.patch("/api/drafts/:id", async (c) => {
    try {
      const patch = await c.req.json();
      const updated = service.updateDraft(c.req.param("id"), patch);
      return c.json(updated);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Inbox Comments
  app.get("/api/inbox", (c) => {
    const platform = c.req.query("platform") as PlatformId | undefined;
    return c.json(service.listInboxComments({ platform }));
  });

  app.post("/api/inbox/ingest", async (c) => {
    const body = await c.req.json();
    const comment = service.ingestComment(body);
    return c.json(comment, 201);
  });

  app.post("/api/inbox/triage-all", async (c) => {
    const body = await c.req.json().catch(() => ({}));
    const result = await service.triageAllPending({
      autoExecuteL0: Boolean((body as { autoExecuteL0?: boolean }).autoExecuteL0),
    });
    return c.json(result);
  });

  app.post("/api/inbox/:id/triage", async (c) => {
    try {
      const body = await c.req.json().catch(() => ({}));
      const result = await service.triageComment(c.req.param("id"), {
        autoExecuteL0: Boolean((body as { autoExecuteL0?: boolean }).autoExecuteL0),
      });
      return c.json(result);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Approval Queue
  app.get("/api/approvals", (c) => {
    const status = c.req.query("status") as "pending" | "approved" | "rejected" | "executed" | "failed" | undefined;
    return c.json(service.listApprovals(status));
  });

  app.post("/api/approvals/:id/approve", async (c) => {
    try {
      const body = (await c.req.json().catch(() => ({}))) as {
        decisionNote?: string;
        overrideReplyText?: string;
      };
      const result = await service.approveAction(
        c.req.param("id"),
        body.decisionNote,
        body.overrideReplyText
      );
      return c.json(result, result.ok ? 200 : 422);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 400);
    }
  });

  app.post("/api/approvals/:id/reject", async (c) => {
    try {
      const body = (await c.req.json().catch(() => ({}))) as { decisionNote?: string };
      const updated = service.rejectAction(c.req.param("id"), body.decisionNote);
      return c.json(updated);
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  // Audit Log
  app.get("/api/audit", (c) => {
    const limit = Number(c.req.query("limit") ?? 100);
    return c.json(service.listAuditLogs(Number.isFinite(limit) ? limit : 100));
  });

  // Static Web Console serving (if web/dist exists)
  const resolvedDist = webDistDir ?? path.resolve(process.cwd(), "web", "dist");
  app.get("*", (c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ error: "Not found" }, 404);
    }
    if (!fs.existsSync(resolvedDist)) {
      return c.text(
        "SocialPilot API is running. Build the Web Console with `npm run web:build` to enable the UI.",
        200
      );
    }
    const reqRel = c.req.path === "/" ? "index.html" : c.req.path.replace(/^\/+/, "");
    const candidate = path.resolve(resolvedDist, reqRel);
    const target =
      candidate.startsWith(resolvedDist) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.join(resolvedDist, "index.html");

    if (!fs.existsSync(target)) {
      return c.text("Web Console index.html not found", 404);
    }
    const ext = path.extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    return c.body(fs.readFileSync(target), 200, { "Content-Type": contentType });
  });

  return app;
}
