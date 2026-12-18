import { startControlPlaneServer } from "./start.js";

const running = await startControlPlaneServer();

console.log(`[SocialPilot] Control plane listening on ${running.url}`);
console.log(`[SocialPilot] Browser bridge WebSocket on ${running.wsUrl}`);
console.log(
  `[SocialPilot] LLM mode: ${
    running.service.llm.mockMode
      ? "offline heuristic (set ANTHROPIC_API_KEY to enable Claude Opus 5.5 / Haiku 5.5)"
      : `${running.service.llm.primaryModel} + ${running.service.llm.triageModel}`
  }`
);

const shutdown = async () => {
  console.log("\n[SocialPilot] Shutting down...");
  await running.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
