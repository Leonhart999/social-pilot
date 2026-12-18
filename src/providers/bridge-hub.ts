import crypto from "node:crypto";
import type { IncomingMessage, Server as HttpServer } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import type { PlatformId } from "../shared/types.js";

export interface BridgeTabInfo {
  platform: PlatformId;
  tabId?: number;
  url?: string;
  loggedIn: boolean;
  handle?: string;
}

export interface BridgeClientState {
  clientId: string;
  connectedAt: string;
  lastSeenAt: string;
  lastPingAt: string | null;
  platforms: BridgeTabInfo[];
}

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface IncomingHelloMessage {
  type: "hello";
  clientId?: string;
  platforms?: BridgeTabInfo[];
}

interface IncomingRpcResponse {
  type: "rpc_response";
  requestId: string;
  ok: boolean;
  data?: unknown;
  error?: string;
}

interface IncomingPing {
  type: "ping";
}

type IncomingBridgeMessage = IncomingHelloMessage | IncomingRpcResponse | IncomingPing;

export class BridgeWsHub {
  private wss: WebSocketServer;
  private clients = new Map<WebSocket, BridgeClientState>();
  private pending = new Map<string, PendingRpc>();

  constructor() {
    this.wss = new WebSocketServer({ noServer: true });
    this.wss.on("connection", (ws) => this.handleConnection(ws));
  }

  attachToServer(server: HttpServer, path = "/bridge"): void {
    server.on("upgrade", (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const reqPath = (req.url ?? "").split("?")[0];
      if (reqPath !== path) {
        return;
      }
      this.wss.handleUpgrade(req, socket, head, (ws) => {
        this.wss.emit("connection", ws, req);
      });
    });
  }

  private handleConnection(ws: WebSocket): void {
    const now = new Date().toISOString();
    const state: BridgeClientState = {
      clientId: `ext-${crypto.randomUUID().slice(0, 8)}`,
      connectedAt: now,
      lastSeenAt: now,
      lastPingAt: null,
      platforms: [],
    };
    this.clients.set(ws, state);

    ws.on("message", (raw) => {
      const current = this.clients.get(ws);
      if (current) {
        current.lastSeenAt = new Date().toISOString();
      }
      let msg: IncomingBridgeMessage;
      try {
        msg = JSON.parse(raw.toString("utf8")) as IncomingBridgeMessage;
      } catch {
        return;
      }

      if (msg.type === "hello") {
        if (current) {
          if (msg.clientId) current.clientId = msg.clientId;
          current.platforms = Array.isArray(msg.platforms) ? msg.platforms : [];
        }
        ws.send(JSON.stringify({ type: "hello_ack", clientId: current?.clientId }));
        return;
      }

      if (msg.type === "ping") {
        const ts = new Date().toISOString();
        if (current) {
          current.lastPingAt = ts;
        }
        ws.send(JSON.stringify({ type: "pong", ts }));
        return;
      }

      if (msg.type === "rpc_response" && msg.requestId) {
        const entry = this.pending.get(msg.requestId);
        if (!entry) return;
        clearTimeout(entry.timer);
        this.pending.delete(msg.requestId);
        if (msg.ok) {
          entry.resolve(msg.data);
        } else {
          entry.reject(new Error(msg.error ?? "Bridge RPC failed"));
        }
      }
    });

    ws.on("close", () => {
      this.clients.delete(ws);
    });

    ws.on("error", () => {
      this.clients.delete(ws);
    });
  }

  getStatus(): {
    connectedClients: number;
    connectedCount: number;
    lastPingAt: string | null;
    clients: BridgeClientState[];
    availablePlatforms: PlatformId[];
  } {
    const list = [...this.clients.values()];
    const platforms = new Set<PlatformId>();
    let lastPingAt: string | null = null;
    for (const c of list) {
      if (c.lastPingAt && (!lastPingAt || c.lastPingAt > lastPingAt)) {
        lastPingAt = c.lastPingAt;
      }
      for (const p of c.platforms) {
        if (p.loggedIn) platforms.add(p.platform);
      }
    }
    return {
      connectedClients: list.length,
      connectedCount: list.length,
      lastPingAt,
      clients: list,
      availablePlatforms: [...platforms],
    };
  }

  hasConnectedPlatform(platform: PlatformId): boolean {
    for (const [ws, state] of this.clients.entries()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (state.platforms.some((p) => p.platform === platform)) {
        return true;
      }
    }
    return false;
  }

  private findSocketForPlatform(platform: PlatformId): WebSocket | undefined {
    let fallback: WebSocket | undefined;
    for (const [ws, state] of this.clients.entries()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      if (state.platforms.some((p) => p.platform === platform && p.loggedIn)) {
        return ws;
      }
      if (!fallback) fallback = ws;
    }
    return fallback;
  }

  async call<T = unknown>(
    platform: PlatformId,
    method: "checkAuth" | "publishPost" | "syncComments" | "replyComment",
    params: Record<string, unknown>,
    timeoutMs = 15_000
  ): Promise<T> {
    const ws = this.findSocketForPlatform(platform);
    if (!ws) {
      throw new Error(
        `No browser bridge extension connected for ${platform}. Load the Chrome/Edge extension and open a logged-in tab.`
      );
    }

    const requestId = crypto.randomUUID();
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Bridge RPC '${method}' for ${platform} timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.pending.set(requestId, {
        resolve: resolve as (v: unknown) => void,
        reject,
        timer,
      });

      try {
        ws.send(
          JSON.stringify({
            type: "rpc_request",
            requestId,
            platform,
            method,
            params,
          })
        );
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  async close(): Promise<void> {
    for (const [id, p] of this.pending.entries()) {
      clearTimeout(p.timer);
      p.reject(new Error("BridgeWsHub closed"));
      this.pending.delete(id);
    }
    for (const ws of this.clients.keys()) {
      ws.terminate();
    }
    this.clients.clear();
    await new Promise<void>((resolve) => this.wss.close(() => resolve()));
  }
}
