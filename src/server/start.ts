import type { Server as HttpServer } from "node:http";
import { serve } from "@hono/node-server";
import { SocialPilotService, type SocialPilotServiceOptions } from "../core/service.js";
import type { EmbeddedBrowserAdapter } from "../shared/types.js";
import { createApp } from "./app.js";

export interface ControlPlaneStartOptions extends SocialPilotServiceOptions {
  host?: string;
  port?: number;
  webDistDir?: string;
  embeddedAdapter?: EmbeddedBrowserAdapter;
}

export interface RunningControlPlane {
  service: SocialPilotService;
  server: HttpServer;
  host: string;
  port: number;
  url: string;
  wsUrl: string;
  close: () => Promise<void>;
}

export async function startControlPlaneServer(
  options: ControlPlaneStartOptions = {}
): Promise<RunningControlPlane> {
  const host = options.host ?? process.env.HOST ?? "127.0.0.1";
  const requestedPort = options.port ?? Number(process.env.PORT ?? 4318);

  const service = new SocialPilotService({
    dbPath: options.dbPath ?? process.env.SOCIAL_PILOT_DB ?? "data/social-pilot.sqlite",
    seedIfEmpty: options.seedIfEmpty ?? false,
    llmOptions: options.llmOptions,
    bridgeHub: options.bridgeHub,
    embeddedAdapter: options.embeddedAdapter,
  });

  const app = createApp(service, options.webDistDir, options.embeddedAdapter);

  const { server, address, port } = await new Promise<{
    server: HttpServer;
    address: string;
    port: number;
  }>((resolve, reject) => {
    const httpServer = serve(
      {
        fetch: app.fetch,
        hostname: host,
        port: requestedPort,
      },
      (info) => {
        resolve({
          server: httpServer as unknown as HttpServer,
          address: info.address,
          port: info.port,
        });
      }
    );
    (httpServer as unknown as HttpServer).once("error", reject);
  });

  service.bridgeHub.attachToServer(server, "/bridge");

  const resolvedHost = address === "::" || address === "0.0.0.0" ? "127.0.0.1" : address;
  const url = `http://${resolvedHost}:${port}`;
  const wsUrl = `ws://${resolvedHost}:${port}/bridge`;

  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await service.close();
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, 3000);
      timer.unref?.();
      server.close(done);
      server.closeAllConnections?.();
    });
  };

  return {
    service,
    server,
    host: resolvedHost,
    port,
    url,
    wsUrl,
    close,
  };
}
