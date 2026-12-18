import type { Server as HttpServer } from "node:http";
import { serve } from "@hono/node-server";
import { SocialPilotService } from "../core/service.js";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT ?? 4318);
const HOST = process.env.HOST ?? "127.0.0.1";

const service = new SocialPilotService({
  dbPath: process.env.SOCIAL_PILOT_DB ?? "data/social-pilot.sqlite",
  seedIfEmpty: true,
});

const app = createApp(service);

const server = serve(
  {
    fetch: app.fetch,
    hostname: HOST,
    port: PORT,
  },
  (info) => {
    console.log(`[SocialPilot] Control plane listening on http://${info.address}:${info.port}`);
    console.log(`[SocialPilot] Browser bridge WebSocket on ws://${info.address}:${info.port}/bridge`);
    console.log(
      `[SocialPilot] LLM mode: ${service.llm.mockMode ? "offline heuristic (set ANTHROPIC_API_KEY to enable Claude Opus 5.5 / Haiku 5.5)" : `${service.llm.primaryModel} + ${service.llm.triageModel}`}`
    );
  }
);

service.bridgeHub.attachToServer(server as unknown as HttpServer, "/bridge");

const shutdown = async () => {
  console.log("\n[SocialPilot] Shutting down...");
  await service.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
