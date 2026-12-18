# SocialPilot

Local-first multi-platform social media aggregation hub and AI agent control plane.

SocialPilot connects your social accounts through a dual-channel adapter layer (Official APIs + a local Manifest V3 browser extension bridge), adapts your projects or articles into platform-native promotional drafts, triages incoming fan comments with prompt-injection guardrails, and enforces a Human-in-the-Loop approval queue with per-platform daily rate limits and an immutable audit log.

## Architecture

- **Storage (`src/db/`)**: Built-in `node:sqlite` (`DatabaseSync`, zero native compilation) storing accounts, brand personas, post drafts, unified inbox comments, approval queue items, and immutable audit logs.
- **Dual-Channel Providers (`src/providers/`)**:
  - **Official API**: X (`x`), Bluesky (`bluesky`), WeChat Official Account (`wechat_mp`, draft-box only due to July 2025 `freepublish` restrictions on personal/unverified accounts).
  - **Local Browser Bridge (WebSocket `ws://127.0.0.1:4318/bridge`)**: Xiaohongshu (`xiaohongshu`), Zhihu (`zhihu`), Bilibili (`bilibili`). Reuses your own logged-in Chrome/Edge browser session with zero credential theft or headless anti-bot risk.
- **Browser Extension (`extension/`)**: Zero-build Chrome/Edge Manifest V3 extension that connects to the local WebSocket hub, detects active logins, publishes drafts, and syncs comments.
- **AI Agent Layer (`src/agent/`)**:
  - Uses `@anthropic-ai/sdk` with `claude-opus-5-5` (adaptive thinking + streaming) for Work-to-Promo adaptation and reply drafting, and `claude-haiku-5-5` for fast comment triage.
  - Falls back automatically to deterministic offline heuristics when `ANTHROPIC_API_KEY` is unset so the entire app works out of the box.
  - Includes platform-native compliance rules (for example, X <= 280 chars with URLs moved to `followUpComment` to avoid the link surcharge; Xiaohongshu <= 20-char title and <= 1000-char body).
  - Wraps untrusted fan comments in `<untrusted_fan_comment>` XML tags and enforces L0 (`L0_AUTO`), L1 (`L1_APPROVAL`), and L2 (`L2_BLOCKED`) risk tiers.
- **Control Plane Server (`src/server/`)**: Hono HTTP API + WebSocket bridge hub + static hosting for the built React Web Console on `http://127.0.0.1:4318`.
- **MCP Server (`src/mcp/server.ts`)**: Standard stdio MCP server exposing 8 tools so Claude Code, Codex, or OpenClaw can drive SocialPilot directly.
- **Web Control Console (`web/`)**: React + Vite dark-mode dashboard with tabs for Overview, Accounts, Work-to-Promo, Approval Queue, Unified Inbox, and Audit Log.
- **Desktop Shell (`desktop/electron/`)**: Thin Electron 45 wrapper that embeds the Hono + `node:sqlite` control plane in-process, adds a System Tray menu (close-to-tray, Open in Browser, Open Data Folder), and packages into a single portable Windows `.exe`. Core backend (`src/`) and frontend (`web/`) contain zero Electron imports so alternative shells (such as Tauri 2) can be added side by side.

## Prerequisites

- Node.js `>= 22.13.0` (tested on Node `24.22.2` with built-in `node:sqlite`)
- Chrome or Edge (optional, required only for Xiaohongshu / Zhihu / Bilibili browser bridge)

## Quick Start

```bash
# 1. Install backend and web console dependencies
npm install
npm --prefix web install

# 2. Build backend and web console
npm run build
npm run web:build

# 3. Start the local control plane (seeds demo accounts & comments on first run)
npm start
```

Open **http://127.0.0.1:4318** in your browser.

To enable live Claude models instead of offline heuristics, copy `.env.example` and set `ANTHROPIC_API_KEY` in your shell environment before starting:

```bash
export ANTHROPIC_API_KEY="sk-ant-..."
npm start
```

## Development Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run backend with `tsx watch` |
| `npm run web:dev` | Run Vite dev server for `web/` (proxies `/api` and `/bridge` to `127.0.0.1:4318`) |
| `npm run typecheck` | Run TypeScript strict type checking |
| `npm run build` | Compile backend TypeScript to `dist/` |
| `npm run web:build` | Build React Web Console to `web/dist/` |
| `npm test` | Run Vitest suite (`db`, `providers`, `agent`, `server`) |
| `npm run mcp` | Run stdio MCP server via `tsx` |
| `npm run mcp:dist` | Run compiled stdio MCP server from `dist/mcp/server.js` |
| `npm run desktop:dev` | Build backend + web console and launch the Electron desktop app |
| `npm run desktop:pack` | Build an unpacked Windows app directory in `release/win-unpacked/` |
| `npm run desktop:build` | Build portable Windows executable (`release/SocialPilot-<version>-portable.exe`) |

## Building the Windows Desktop App (`.exe`)

```bash
# 1. Build backend, web console, and portable Windows .exe
npm run desktop:build
```

The portable executable is generated at `release/SocialPilot-0.1.0-portable.exe` (with the unpacked directory at `release/win-unpacked/SocialPilot.exe`). When packaged, SQLite data is stored under `%APPDATA%/SocialPilot/data/social-pilot.sqlite` (override with `SOCIAL_PILOT_DB`), and closing the window minimizes SocialPilot to the system tray so the local WebSocket bridge (`ws://127.0.0.1:4318/bridge`) stays online for the browser extension.

## Loading the Chrome / Edge Extension

1. Start the SocialPilot server (`npm start`) so `ws://127.0.0.1:4318/bridge` is listening.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the `extension/` directory in this repository.
4. Log into Xiaohongshu, Zhihu, or Bilibili in your normal browser tabs. Click the SocialPilot extension icon to verify bridge connection status.

## Connecting to Claude Code via MCP

After running `npm run build`, register SocialPilot as a local stdio MCP server in your Claude Code MCP settings:

```json
{
  "mcpServers": {
    "social-pilot": {
      "command": "node",
      "args": ["D:/AI/projects/social-pilot/dist/mcp/server.js"],
      "env": {
        "SOCIAL_PILOT_DB": "D:/AI/projects/social-pilot/data/social-pilot.sqlite"
      }
    }
  }
}
```

### Exposed MCP Tools

- `list_accounts` — List configured social accounts, auth channels, and connection status.
- `adapt_work_to_posts` — Adapt a project/release/article into platform-native drafts and queue them for L1 approval.
- `list_drafts` — List generated post drafts (optionally filtered by platform).
- `list_inbox_comments` — List synced fan comments in the local unified inbox.
- `triage_inbox` — Run prompt-injection guardrails, classify comments, and draft replies.
- `list_approvals` — Inspect the Human-in-the-Loop approval queue.
- `approve_action` — Approve and execute a pending publish or reply action (enforces quotas and L2 blocks).
- `reject_action` — Reject a pending approval item.

## Safety & Rate-Limit Defaults

- **Human-in-the-Loop by default**: All outbound posts and non-trivial replies require explicit approval (`L1_APPROVAL`).
- **Prompt-Injection Blocking**: Comments attempting instruction override, link/promo injection, or data exfiltration are classified `L2_BLOCKED` and cannot be approved for auto-reply.
- **Simulated Demo Mode**: Seeded demo accounts run in dry-run simulation mode until you replace them with real API credentials or connect the browser bridge extension.
