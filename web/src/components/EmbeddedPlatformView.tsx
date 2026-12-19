import { type PlatformId,type PostDraft,type SocialAccount } from "../api";
import type { Locale } from "../i18n";
import { BrowserHost } from "./embedded/BrowserHost";
import { BrowserToolbar } from "./embedded/BrowserToolbar";
import { createBrowserActions } from "./embedded/browserActions";
import { useEmbeddedBrowserSession } from "./embedded/useEmbeddedBrowserSession";

export interface EmbeddedBrowserState {
  activePlatform: string | null;
  activeViewKey?: string | null;
  loadedPlatforms: string[];
  meta: Record<
    string,
    {
      platform?: string;
      accountKey?: string;
      url: string;
      title: string;
      loading: boolean;
      canGoBack: boolean;
      canGoForward: boolean;
      zoomFactor?: number;
      zoomMode?: "auto" | "manual";
    }
  >;
}

export interface EmbeddedBrowserApi {
  show: (
    platform: PlatformId,
    bounds: { x: number; y: number; width: number; height: number },
    url?: string,
    accountKey?: string
  ) => Promise<{ ok: boolean; error?: string; state?: EmbeddedBrowserState }>;
  hide: () => Promise<{ ok: boolean }>;
  setBounds: (bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  }) => Promise<{ ok: boolean }>;
  setZoom?: (
    platform: PlatformId,
    factor: number | "auto",
    accountKey?: string
  ) => Promise<{ ok: boolean; zoomFactor?: number; zoomMode?: "auto" | "manual" }>;
  navigate: (
    platform: PlatformId,
    url: string,
    accountKey?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  reload: (platform: PlatformId, accountKey?: string) => Promise<{ ok: boolean }>;
  goBack: (platform: PlatformId, accountKey?: string) => Promise<{ ok: boolean }>;
  goForward: (platform: PlatformId, accountKey?: string) => Promise<{ ok: boolean }>;
  hibernate: (
    platform: PlatformId,
    accountKey?: string
  ) => Promise<{ ok: boolean; state?: EmbeddedBrowserState }>;
  getState: () => Promise<EmbeddedBrowserState>;
  fillDraft: (
    platform: PlatformId,
    draft: { title?: string | null; body?: string; tags?: string[]; mediaPaths?: string[] },
    accountKey?: string
  ) => Promise<{
    ok: boolean;
    titleFilled?: boolean;
    bodyFilled?: boolean;
    mediaInjected?: number;
    mediaReason?: string;
    error?: string;
  }>;
  syncComments: (
    platform: PlatformId,
    accountKey?: string
  ) => Promise<{
    ok: boolean;
    comments: Array<{
      platform: PlatformId;
      externalCommentId: string;
      externalPostId: string;
      externalPostTitle?: string;
      authorHandle: string;
      authorName: string;
      body: string;
      receivedAt: string;
    }>;
    error?: string;
  }>;
  checkAuth: (
    platform: PlatformId,
    accountKey?: string
  ) => Promise<{
    ok: boolean;
    loggedIn: boolean;
    loaded?: boolean;
    handle?: string | null;
    url?: string;
    error?: string;
  }>;
  pickFiles: (
    kind?: "video" | "image" | "any"
  ) => Promise<{ ok: boolean; canceled?: boolean; paths: string[] }>;
  onStateChange: (listener: (state: EmbeddedBrowserState) => void) => () => void;
}

export interface EmbeddedPlatformViewProps {
  platform: PlatformId;
  sessionKey?: string;
  simple: boolean;
  account?: SocialAccount;
  drafts: PostDraft[];
  locale: Locale;
  suspended: boolean;
  pendingUrl?: { url: string; nonce: number } | null;
  onConsumePendingUrl?: () => void;
  onNotify: (msg: string) => void;
  onRefreshData?: () => Promise<void>;
}

export function EmbeddedPlatformView(props: EmbeddedPlatformViewProps) {
  const model = useEmbeddedBrowserSession(props);
  const {
    bridge, isZh,
  } = model;
  if (!bridge) {
    return (
      <div className="mac-card embedded-fallback">
        <div style={{ fontWeight: 600 }}>
          {isZh ? "请在桌面版中打开内置平台页面" : "Open in desktop app for built-in platform view"}
        </div>
      </div>
    );
  }

  const actions = createBrowserActions(model.actions, bridge);

  return (
    <div className="embedded-shell">
      <BrowserToolbar {...model.browserToolbar} bridge={bridge} {...actions} />

      <BrowserHost {...model.browserHost} />
    </div>
  );
}
