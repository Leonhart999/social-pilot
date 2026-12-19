import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";
import { ApprovalApproveSchema, ApprovalRejectSchema, ApprovalBatchSchema } from "../schemas.js";
import { parseBody, isNotFoundError } from "./http.js";

export function registerApprovalsRoutes(app: Hono, service: SocialPilotService): void {
  app.get("/api/approvals", (c) => {
    const status = c.req.query("status") as "pending" | "approved" | "rejected" | "executed" | "failed" | undefined;
    return c.json(service.listApprovals(status));
  });

  app.post("/api/approvals/batch", async (c) => {
    const parsed = await parseBody(c, ApprovalBatchSchema, "batch approval payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    return c.json(
      await service.batchDecideApprovals(
        parsed.data.ids,
        parsed.data.decision,
        parsed.data.decisionNote
      )
    );
  });

  app.post("/api/approvals/:id/approve", async (c) => {
    const parsed = await parseBody(c, ApprovalApproveSchema, "approval payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      const result = await service.approveAction(
        c.req.param("id"),
        parsed.data.decisionNote,
        parsed.data.overrideReplyText
      );
      return c.json(result, result.ok ? 200 : 422);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });

  app.post("/api/approvals/:id/reject", async (c) => {
    const parsed = await parseBody(c, ApprovalRejectSchema, "rejection payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    try {
      return c.json(service.rejectAction(c.req.param("id"), parsed.data.decisionNote));
    } catch (err) {
      return c.json({ error: err instanceof Error ? err.message : String(err) }, 404);
    }
  });

  app.post("/api/approvals/:id/retry", async (c) => {
    try {
      const result = await service.retryApproval(c.req.param("id"));
      return c.json(result, result.ok ? 200 : 422);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : String(err) },
        isNotFoundError(err) ? 404 : 400
      );
    }
  });
}
