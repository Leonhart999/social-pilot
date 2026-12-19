import fs from "node:fs";
import path from "node:path";
import type { Hono } from "hono";

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
};

export function registerStaticConsole(app: Hono, webDistDir?: string): void {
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
}
