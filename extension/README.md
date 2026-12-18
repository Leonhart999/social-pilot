# SocialPilot Local Bridge (Chrome MV3 Extension)

Load this directory unpacked in Chrome or Edge (`chrome://extensions` -> enable **Developer mode** -> **Load unpacked**). Reload any already-open Xiaohongshu, Zhihu, or Bilibili tabs after installing or updating.

## Setup & Usage

1. Start your local SocialPilot server or Electron desktop app (default bridge endpoint: `ws://127.0.0.1:4318/bridge`).
2. If SocialPilot runs on a custom or ephemeral local port, open the extension popup, update **Server WebSocket URL** (loopback `ws://127.0.0.1:<port>/bridge`), and click **Save**.
3. Open a logged-in Xiaohongshu, Zhihu, or Bilibili tab, open the popup, and click **Share this tab**.
4. Manage all active platform tabs directly from the popup (**Focus** or **Unshare**), or click **Open SocialPilot Console** to jump to the web UI. Only one tab per platform is shared at a time, and selections clear when the browser session ends.

## Capabilities

- **Smart Draft Filling (`publishPost`)**: Locates platform title inputs (using native value setters + `input`/`change` events for React/Vue inputs) and body editors (`contenteditable` or `<textarea>` via `ClipboardEvent` paste, `execCommand`, and `InputEvent` fallbacks), appends formatted `#tag#` hashtags when provided, and displays a Shadow DOM confirmation toast (`#socialpilot-toast`).
- **Comment Sync (`syncComments`)**: Extracts visible comments into SocialPilot's `ProviderSyncedComment` schema (`externalCommentId`, `externalPostId`, `authorHandle`, `authorName`, `body`, `receivedAt`) with deterministic fallback IDs (`dom-<platform>-<hash>`).
- **Reply Drafting (`replyComment`)**: Fills reply drafts from `replyText` (with `text`/`content`/`body` fallbacks) into the focused or detected empty reply box.
- **Connection Resilience**: Sends a WebSocket `{ type: "ping", ts }` heartbeat every 25s, reconnects with exponential backoff, and checks connection health via a periodic `chrome.alarms` schedule.

## Safety & Privacy

- **Human-in-the-loop**: Draft filling never navigates away, overwrites non-empty text, solves captchas, or clicks the final Publish/Submit button (`humanHandoffRequired: true`). Always review before submitting.
- **Loopback only**: Manifest CSP restricts `connect-src` to `ws://127.0.0.1:*` and `http://127.0.0.1:*`. Only share tabs on a trusted machine while your own SocialPilot server owns the port.
- **Minimal data**: The extension never inspects cookies, passwords, or private APIs; it only reads visible auth hints and visible DOM comments on explicitly shared tabs.
