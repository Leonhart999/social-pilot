import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { SocialPilotService } from "../core/service.js";
import { ALL_PLATFORMS, PLATFORM_RULES } from "../shared/platform-rules.js";
import type { PlatformId } from "../shared/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS as [PlatformId, ...PlatformId[]]);

export function createSocialPilotMcpServer(service: SocialPilotService): McpServer {
  const server = new McpServer({
    name: "social-pilot",
    version: "0.1.0",
  });

  server.tool(
    "list_accounts",
    "List all configured social media accounts, auth channels, and connection status.",
    {},
    async () => ({
      content: [{ type: "text", text: JSON.stringify(service.listAccounts(), null, 2) }],
    })
  );

  server.tool(
    "adapt_work_to_posts",
    "Generate platform-native promotional drafts for a project, release, or article and queue them for L1 human approval.",
    {
      title: z.string().min(1),
      summary: z.string().min(1),
      url: z.string().optional(),
      highlights: z.array(z.string()).optional(),
      targetPlatforms: z.array(PlatformEnum).min(1),
      personaId: z.string().optional(),
    },
    async (args) => {
      const result = await service.generatePromoDrafts(args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "list_drafts",
    "List generated social media post drafts, optionally filtered by platform.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => ({
      content: [{ type: "text", text: JSON.stringify(service.listDrafts(platform), null, 2) }],
    })
  );

  server.tool(
    "list_inbox_comments",
    "List synced fan comments in the local unified inbox.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => ({
      content: [
        { type: "text", text: JSON.stringify(service.listInboxComments({ platform }), null, 2) },
      ],
    })
  );

  server.tool(
    "triage_inbox",
    "Run prompt-injection guardrails, classify new comments, and draft persona-aligned replies into the approval queue.",
    {
      autoExecuteL0: z.boolean().optional(),
    },
    async ({ autoExecuteL0 }) => {
      const result = await service.triageAllPending({ autoExecuteL0: Boolean(autoExecuteL0) });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "list_approvals",
    "List items in the Human-in-the-Loop approval queue.",
    {
      status: z.enum(["pending", "approved", "rejected", "executed", "failed"]).optional(),
    },
    async ({ status }) => ({
      content: [{ type: "text", text: JSON.stringify(service.listApprovals(status), null, 2) }],
    })
  );

  server.tool(
    "approve_action",
    "Approve and execute a pending post publication or comment reply (enforces daily rate limits and L2 blocks).",
    {
      approvalId: z.string().min(1),
      decisionNote: z.string().optional(),
      overrideReplyText: z.string().optional(),
    },
    async ({ approvalId, decisionNote, overrideReplyText }) => {
      const result = await service.approveAction(approvalId, decisionNote, overrideReplyText);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "reject_action",
    "Reject a pending approval item and mark its target draft or comment as rejected/ignored.",
    {
      approvalId: z.string().min(1),
      decisionNote: z.string().optional(),
    },
    async ({ approvalId, decisionNote }) => {
      const result = service.rejectAction(approvalId, decisionNote);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "get_platform_rules",
    "Return platform capability limits, quotas, default auth channels, and publishing rules, optionally filtered to a single platform.",
    {
      platform: PlatformEnum.optional(),
    },
    async ({ platform }) => {
      const payload = platform ? PLATFORM_RULES[platform] : PLATFORM_RULES;
      return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      };
    }
  );

  server.tool(
    "verify_account",
    "Verify credentials or browser bridge connectivity for a configured social media account.",
    {
      accountId: z.string().min(1),
    },
    async ({ accountId }) => {
      const result = await service.verifyAccount(accountId);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "list_audit_logs",
    "List recent SocialPilot audit log entries in reverse chronological order.",
    {
      limit: z.number().int().min(1).max(500).optional(),
    },
    async ({ limit }) => ({
      content: [{ type: "text", text: JSON.stringify(service.listAuditLogs(limit), null, 2) }],
    })
  );

  return server;
}

const isDirectEntry = Boolean(
  process.argv[1] &&
    path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
);

if (isDirectEntry) {
  const service = new SocialPilotService({
    dbPath: process.env.SOCIAL_PILOT_DB ?? "data/social-pilot.sqlite",
    seedIfEmpty: true,
  });
  const server = createSocialPilotMcpServer(service);
  const transport = new StdioServerTransport();
  server.connect(transport).catch((err) => {
    console.error("[SocialPilot MCP] Fatal error:", err);
    process.exit(1);
  });
}
