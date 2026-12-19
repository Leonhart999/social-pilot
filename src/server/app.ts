import { Hono } from "hono";
import { cors } from "hono/cors";
import type { SocialPilotService } from "../core/service.js";
import type { EmbeddedBrowserAdapter } from "../shared/types.js";
import { registerWorkspaceRoutes } from "./routes/workspace.js";
import { registerAccountsRoutes } from "./routes/accounts.js";
import { registerPersonasRoutes } from "./routes/personas.js";
import { registerDraftsRoutes } from "./routes/drafts.js";
import { registerInboxRoutes } from "./routes/inbox.js";
import { registerApprovalsRoutes } from "./routes/approvals.js";
import { registerAuditRoutes } from "./routes/audit.js";
import { registerEmbeddedRoutes } from "./routes/embedded.js";
import { registerStaticConsole } from "./routes/static.js";

export function createApp(
  service: SocialPilotService,
  webDistDir?: string,
  embeddedAdapter?: EmbeddedBrowserAdapter
): Hono {
  const app = new Hono();

  app.use("/api/*", cors());

  registerWorkspaceRoutes(app, service, embeddedAdapter);
  registerAccountsRoutes(app, service);
  registerPersonasRoutes(app, service);
  registerDraftsRoutes(app, service);
  registerInboxRoutes(app, service);
  registerApprovalsRoutes(app, service);
  registerAuditRoutes(app, service);
  registerEmbeddedRoutes(app, service, embeddedAdapter);
  registerStaticConsole(app, webDistDir);

  return app;
}
