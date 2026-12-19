importScripts("platforms-cn.js");

const DEFAULT_BRIDGE_URL = "ws://127.0.0.1:4318/bridge";
const HEARTBEAT_INTERVAL_MS = 25000;
const MAX_RETRY_MS = 60000;

const LEGACY_HOSTS = {
  xiaohongshu: "xiaohongshu.com",
  zhihu: "zhihu.com",
  bilibili: "bilibili.com"
};

const SUPPORTED_METHODS = new Set([
  "checkAuth",
  "syncComments",
  "publishPost",
  "replyComment"
]);

let ws = null;
let activeBridgeUrl = null;
let heartbeatTimer = null;
let reconnectTimer = null;
let retryMs = 1000;
let retryDeadline = 0;
let connecting = false;

function detectPlatform(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    const exact = Object.values(globalThis.SocialPilotCN).find((cfg) => cfg.matchHosts.includes(parsed.hostname));
    if (exact) return parsed.port || parsed.username || parsed.password ? null : exact.platform;
    return (
      Object.keys(LEGACY_HOSTS).find(
        (key) => parsed.hostname === LEGACY_HOSTS[key] || parsed.hostname.endsWith(`.${LEGACY_HOSTS[key]}`)
      ) || null
    );
  } catch {
    return null;
  }
}

function normalizeBridgeUrl(raw) {
  const trimmed = String(raw || "").trim();
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Enter a valid WebSocket URL (for example, ws://127.0.0.1:4318/bridge).");
  }
  if (parsed.protocol !== "ws:") {
    throw new Error("Bridge URL must use the ws:// protocol.");
  }
  if (parsed.hostname !== "127.0.0.1") {
    throw new Error("Bridge URL must target loopback host 127.0.0.1.");
  }
  if (!parsed.pathname || parsed.pathname === "/") {
    parsed.pathname = "/bridge";
  }
  return parsed.toString();
}

function deriveConsoleUrl(bridgeUrl) {
  try {
    const parsed = new URL(bridgeUrl || DEFAULT_BRIDGE_URL);
    const port = parsed.port || "4318";
    return `http://127.0.0.1:${port}/`;
  } catch {
    return "http://127.0.0.1:4318/";
  }
}

async function getBridgeUrl() {
  const { bridgeUrl } = await chrome.storage.local.get("bridgeUrl");
  if (typeof bridgeUrl === "string" && bridgeUrl.trim()) {
    try {
      return normalizeBridgeUrl(bridgeUrl);
    } catch {
      return DEFAULT_BRIDGE_URL;
    }
  }
  return DEFAULT_BRIDGE_URL;
}

async function getSharedTabs() {
  const { enabledTabs = [] } = await chrome.storage.session.get("enabledTabs");
  if (!enabledTabs.length) return [];
  const allTabs = await chrome.tabs.query({});
  const validTabs = [];
  const validEntries = [];

  for (const entry of enabledTabs) {
    const tab = allTabs.find(
      (candidate) => candidate.id === entry.id && detectPlatform(candidate.url) === entry.platform
    );
    if (tab) {
      validTabs.push(tab);
      validEntries.push(entry);
    }
  }

  if (validEntries.length !== enabledTabs.length) {
    await chrome.storage.session.set({ enabledTabs: validEntries });
  }
  return validTabs;
}

async function callTab(tab, method, params) {
  return chrome.tabs.sendMessage(tab.id, { kind: "platform", platform: detectPlatform(tab.url), method, params });
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function startHeartbeat(socket) {
  stopHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (socket !== ws || socket.readyState !== WebSocket.OPEN) {
      stopHeartbeat();
      return;
    }
    try {
      socket.send(JSON.stringify({ type: "ping", ts: Date.now() }));
    } catch {
      stopHeartbeat();
    }
  }, HEARTBEAT_INTERVAL_MS);
}

async function announce(socket) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  const platforms = [];
  const shared = await getSharedTabs();

  for (const tab of shared) {
    try {
      const response = await callTab(tab, "checkAuth", {});
      if (response?.ok && response.data) {
        platforms.push({
          ...response.data,
          tabId: tab.id,
          url: new URL(tab.url).origin
        });
      }
    } catch (err) {
      console.warn("Shared tab unavailable:", err?.message || err);
    }
  }

  let { clientId } = await chrome.storage.local.get("clientId");
  if (!clientId) {
    clientId = crypto.randomUUID();
    await chrome.storage.local.set({ clientId });
  }

  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: "hello", clientId, platforms }));
  }
}

function scheduleReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  const delay = retryMs;
  retryDeadline = Date.now() + delay;
  retryMs = Math.min(MAX_RETRY_MS, retryMs * 2);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect().catch((err) => console.warn("Reconnect error:", err?.message || err));
  }, delay);
}

async function connect(force = false) {
  if (connecting) return;
  const targetUrl = await getBridgeUrl();

  if (ws) {
    if (!force && activeBridgeUrl === targetUrl) return;
    const previous = ws;
    ws = null;
    activeBridgeUrl = null;
    stopHeartbeat();
    try {
      previous.close();
    } catch {
      // Ignore close errors.
    }
  }

  if (!force && Date.now() < retryDeadline) return;

  connecting = true;
  try {
    const socket = new WebSocket(targetUrl);
    ws = socket;
    activeBridgeUrl = targetUrl;

    socket.onopen = () => {
      if (socket !== ws) return;
      retryMs = 1000;
      retryDeadline = 0;
      startHeartbeat(socket);
      announce(socket).catch((err) => console.error("Announce failed:", err));
    };

    socket.onclose = () => {
      if (socket !== ws) return;
      ws = null;
      activeBridgeUrl = null;
      stopHeartbeat();
      scheduleReconnect();
    };

    socket.onerror = () => {
      try {
        socket.close();
      } catch {
        // Ignore close errors.
      }
    };

    socket.onmessage = async (event) => {
      let msg;
      try {
        if (typeof event.data !== "string" || event.data.length > 100000) {
          throw new Error("Invalid request size.");
        }
        msg = JSON.parse(event.data);
      } catch (err) {
        console.warn("Ignoring malformed bridge message:", err?.message || err);
        return;
      }

      if (msg?.type === "hello_ack" || msg?.type === "pong") {
        return;
      }

      if (msg?.type !== "rpc_request" || typeof msg.requestId !== "string" || msg.requestId.length > 160) {
        return;
      }

      let result;
      try {
        if (!SUPPORTED_METHODS.has(msg.method) || typeof msg.platform !== "string" ||
            !(Object.hasOwn(LEGACY_HOSTS, msg.platform) || Object.hasOwn(globalThis.SocialPilotCN, msg.platform))) {
          throw new Error("Unsupported RPC.");
        }
        const matches = (await getSharedTabs()).filter(
          (tab) => detectPlatform(tab.url) === msg.platform
        );
        if (matches.length !== 1) {
          throw new Error(`Share a ${msg.platform} tab in the SocialPilot extension first.`);
        }
        result = await callTab(matches[0], msg.method, msg.params || {});
        if (typeof result?.ok !== "boolean") {
          throw new Error("Invalid content script response.");
        }
      } catch (err) {
        result = { ok: false, error: err?.message || String(err) };
      }

      if (socket.readyState === WebSocket.OPEN) {
        socket.send(
          JSON.stringify({
            type: "rpc_response",
            requestId: msg.requestId,
            ...result
          })
        );
      }
    };
  } finally {
    connecting = false;
  }
}

async function refresh() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    await announce(ws);
  } else {
    await connect();
  }
}

async function buildPopupStatus() {
  const bridgeUrl = await getBridgeUrl();
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const sharedTabs = await getSharedTabs();
  const activePlatform = detectPlatform(activeTab?.url);
  const currentShared = Boolean(
    activeTab && activePlatform && sharedTabs.some((tab) => tab.id === activeTab.id)
  );

  return {
    wsConnected: ws?.readyState === WebSocket.OPEN,
    bridgeUrl,
    consoleUrl: deriveConsoleUrl(bridgeUrl),
    currentTab: {
      tabId: activeTab?.id ?? null,
      windowId: activeTab?.windowId ?? null,
      platform: activePlatform,
      supported: Boolean(activePlatform),
      videoFirst: Boolean(globalThis.SocialPilotCN[activePlatform]?.videoFirst),
      shared: currentShared,
      title: activeTab?.title || "",
      url: activeTab?.url || ""
    },
    allSharedTabs: sharedTabs.map((tab) => ({
      tabId: tab.id,
      windowId: tab.windowId,
      platform: detectPlatform(tab.url),
      title: tab.title || tab.url || "Shared tab",
      url: tab.url || ""
    }))
  };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.url !== chrome.runtime.getURL("popup.html")) return;

  const action = message?.action || message?.kind;
  (async () => {
    if (action === "getStatus" || action === "status") {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        retryDeadline = 0;
        connect().catch(() => {});
      }
      reply(await buildPopupStatus());
      return;
    }

    if (action === "toggleCurrentTab" || action === "toggle") {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const platform = detectPlatform(activeTab?.url);
      if (!activeTab || !platform) {
        throw new Error("Open a supported platform tab to share.");
      }

      let { enabledTabs = [] } = await chrome.storage.session.get("enabledTabs");
      const alreadyShared = enabledTabs.some(
        (entry) => entry.id === activeTab.id && entry.platform === platform
      );
      enabledTabs = enabledTabs.filter(
        (entry) => entry.id !== activeTab.id && entry.platform !== platform
      );
      if (!alreadyShared) {
        enabledTabs.push({ id: activeTab.id, platform });
      }
      await chrome.storage.session.set({ enabledTabs });
      retryDeadline = 0;
      await refresh();
      reply(await buildPopupStatus());
      return;
    }

    if (action === "unsharePlatform") {
      let { enabledTabs = [] } = await chrome.storage.session.get("enabledTabs");
      enabledTabs = enabledTabs.filter((entry) => {
        if (typeof message.tabId === "number" && entry.id === message.tabId) return false;
        if (typeof message.platform === "string" && entry.platform === message.platform) return false;
        return true;
      });
      await chrome.storage.session.set({ enabledTabs });
      await refresh();
      reply(await buildPopupStatus());
      return;
    }

    if (action === "focusTab") {
      if (typeof message.tabId !== "number") {
        throw new Error("Missing tabId.");
      }
      const tab = await chrome.tabs.get(message.tabId);
      await chrome.tabs.update(tab.id, { active: true });
      if (typeof tab.windowId === "number") {
        await chrome.windows.update(tab.windowId, { focused: true });
      }
      reply({ ok: true });
      return;
    }

    if (action === "setBridgeUrl") {
      const normalized = normalizeBridgeUrl(message.bridgeUrl);
      await chrome.storage.local.set({ bridgeUrl: normalized });
      retryMs = 1000;
      retryDeadline = 0;
      await connect(true);
      reply(await buildPopupStatus());
      return;
    }

    throw new Error(`Unknown popup action: ${String(action)}`);
  })().catch((err) => {
    reply({ error: err?.message || String(err) });
  });

  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { enabledTabs = [] } = await chrome.storage.session.get("enabledTabs");
  if (enabledTabs.some((entry) => entry.id === tabId)) {
    await chrome.storage.session.set({
      enabledTabs: enabledTabs.filter((entry) => entry.id !== tabId)
    });
    await refresh();
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "complete") {
    refresh().catch((err) => console.warn("Refresh on tab update failed:", err?.message || err));
  }
});

chrome.alarms.create("bridge", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "bridge") {
    refresh().catch((err) => console.warn("Alarm refresh failed:", err?.message || err));
  }
});

connect().catch((err) => console.warn("Initial connect failed:", err?.message || err));
