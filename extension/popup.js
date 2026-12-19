const PLATFORM_LABELS = {
  xiaohongshu: "Xiaohongshu",
  zhihu: "Zhihu",
  bilibili: "Bilibili",
  weibo: "Weibo",
  douyin: "Douyin",
  kuaishou: "Kuaishou",
  wechat_channels: "WeChat Channels",
  toutiao: "Toutiao",
  baijiahao: "Baijiahao",
  douban: "Douban Broadcast",
  tieba: "Baidu Tieba",
  csdn: "CSDN",
  juejin: "Juejin"
};

const connectionPill = document.getElementById("connection-pill");
const connectionText = document.getElementById("connection-text");
const currentPlatformBadge = document.getElementById("current-platform-badge");
const currentTabTitle = document.getElementById("current-tab-title");
const currentHint = document.getElementById("current-hint");
const toggleCurrentBtn = document.getElementById("toggle-current");
const sharedCountEl = document.getElementById("shared-count");
const sharedListEl = document.getElementById("shared-list");
const sharedEmptyEl = document.getElementById("shared-empty");
const bridgeUrlInput = document.getElementById("bridge-url");
const saveUrlBtn = document.getElementById("save-url");
const feedbackEl = document.getElementById("feedback");
const openConsoleBtn = document.getElementById("open-console");

let latestConsoleUrl = "http://127.0.0.1:4318/";
let urlInputTouched = false;

function formatPlatform(platform) {
  return PLATFORM_LABELS[platform] || platform || "Unsupported";
}

function setFeedback(text, kind = "") {
  feedbackEl.textContent = text;
  feedbackEl.className = kind ? `feedback ${kind}` : "feedback";
}

async function sendRpc(payload) {
  const response = await chrome.runtime.sendMessage(payload);
  if (response?.error) {
    throw new Error(response.error);
  }
  return response;
}

function renderStatus(state) {
  const connected = Boolean(state.wsConnected);
  connectionPill.className = connected ? "pill connected" : "pill";
  connectionText.textContent = connected ? "Connected" : "Offline";

  if (state.consoleUrl) {
    latestConsoleUrl = state.consoleUrl;
  }

  if (!urlInputTouched && state.bridgeUrl) {
    bridgeUrlInput.value = state.bridgeUrl;
  }

  const current = state.currentTab || {};
  if (current.supported) {
    currentPlatformBadge.hidden = false;
    currentPlatformBadge.textContent = formatPlatform(current.platform);
    currentTabTitle.textContent = current.title || current.url || "Supported tab";
    currentHint.textContent = current.videoFirst
      ? "Select your video on the platform first. Review the filled draft and publish manually."
      : "Open an empty composer for drafts or a comment list for sync. Review and submit manually.";
    toggleCurrentBtn.disabled = false;
    toggleCurrentBtn.textContent = current.shared ? "Stop sharing" : "Share this tab";
    toggleCurrentBtn.className = current.shared ? "btn-danger" : "btn-primary";
  } else {
    currentPlatformBadge.hidden = true;
    currentTabTitle.textContent = "Open a supported site or creator dashboard";
    currentHint.textContent = Object.values(PLATFORM_LABELS).join(", ");
    toggleCurrentBtn.disabled = true;
    toggleCurrentBtn.textContent = "Share this tab";
    toggleCurrentBtn.className = "btn-primary";
  }

  const sharedTabs = Array.isArray(state.allSharedTabs) ? state.allSharedTabs : [];
  sharedCountEl.textContent = String(sharedTabs.length);
  sharedListEl.innerHTML = "";
  sharedEmptyEl.hidden = sharedTabs.length > 0;

  for (const item of sharedTabs) {
    const li = document.createElement("li");
    li.className = "shared-item";

    const info = document.createElement("div");
    info.className = "shared-info";

    const platformEl = document.createElement("span");
    platformEl.className = "shared-platform";
    platformEl.textContent = formatPlatform(item.platform);

    const titleEl = document.createElement("span");
    titleEl.className = "shared-title";
    titleEl.textContent = item.title || item.url || "Shared tab";
    titleEl.title = item.title || item.url || "";

    info.append(platformEl, titleEl);

    const actions = document.createElement("div");
    actions.className = "shared-actions";

    const focusBtn = document.createElement("button");
    focusBtn.type = "button";
    focusBtn.className = "btn-mini";
    focusBtn.textContent = "Focus";
    focusBtn.addEventListener("click", async () => {
      try {
        await sendRpc({ action: "focusTab", tabId: item.tabId });
      } catch (err) {
        setFeedback(err.message, "error");
      }
    });

    const unshareBtn = document.createElement("button");
    unshareBtn.type = "button";
    unshareBtn.className = "btn-mini btn-mini-danger";
    unshareBtn.textContent = "Unshare";
    unshareBtn.addEventListener("click", async () => {
      try {
        const next = await sendRpc({
          action: "unsharePlatform",
          platform: item.platform,
          tabId: item.tabId
        });
        renderStatus(next);
        setFeedback(`Unshared ${formatPlatform(item.platform)}.`, "ok");
      } catch (err) {
        setFeedback(err.message, "error");
      }
    });

    actions.append(focusBtn, unshareBtn);
    li.append(info, actions);
    sharedListEl.appendChild(li);
  }
}

async function refreshStatus() {
  try {
    const state = await sendRpc({ action: "getStatus" });
    renderStatus(state);
  } catch (err) {
    connectionText.textContent = "Error";
    setFeedback(err.message, "error");
  }
}

toggleCurrentBtn.addEventListener("click", async () => {
  toggleCurrentBtn.disabled = true;
  try {
    const state = await sendRpc({ action: "toggleCurrentTab" });
    renderStatus(state);
    setFeedback("", "");
  } catch (err) {
    setFeedback(err.message, "error");
    toggleCurrentBtn.disabled = false;
  }
});

bridgeUrlInput.addEventListener("input", () => {
  urlInputTouched = true;
});

saveUrlBtn.addEventListener("click", async () => {
  saveUrlBtn.disabled = true;
  try {
    const state = await sendRpc({
      action: "setBridgeUrl",
      bridgeUrl: bridgeUrlInput.value
    });
    urlInputTouched = false;
    renderStatus(state);
    setFeedback("Saved server URL.", "ok");
    setTimeout(() => {
      refreshStatus().catch(() => {});
    }, 600);
  } catch (err) {
    setFeedback(err.message, "error");
  } finally {
    saveUrlBtn.disabled = false;
  }
});

openConsoleBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: latestConsoleUrl });
});

refreshStatus();
