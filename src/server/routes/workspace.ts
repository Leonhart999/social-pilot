import type { Hono } from "hono";
import type { SocialPilotService } from "../../core/service.js";
import { PLATFORM_RULES } from "../../shared/platform-rules.js";
import type { EmbeddedBrowserAdapter } from "../../shared/types.js";

export function registerWorkspaceRoutes(app: Hono, service: SocialPilotService, embeddedAdapter?: EmbeddedBrowserAdapter): void {
  app.get("/api/health", (c) =>
    c.json({
      ok: true,
      service: "social-pilot",
      version: "0.3.0",
      desktopEmbedded: Boolean(embeddedAdapter),
      timestamp: new Date().toISOString(),
    })
  );

  app.get("/api/dashboard", (c) => c.json(service.getDashboardSummary()));

  app.get("/api/export", (c) => c.json(service.exportWorkspace()));

  app.get("/api/platforms", (c) => c.json(Object.values(PLATFORM_RULES)));

  app.get("/api/bridge/status", (c) => {
    const status = service.bridgeHub.getStatus();
    return c.json({
      ...status,
      platforms: status.availablePlatforms,
      clients: status.clients.map((cl) => ({
        ...cl,
        lastPingAt: cl.lastPingAt ?? null,
        tabs: cl.platforms.map((p) => ({
          tabId: p.tabId ?? 0,
          platform: p.platform,
          url: p.url ?? "",
          loggedIn: p.loggedIn,
          handle: p.handle,
        })),
      })),
    });
  });
}
