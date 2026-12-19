import { lazy, Suspense, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { isDemoAccount, needsReply } from "../workspace";
import type {
  ApprovalItem,
  AuditLogEntry,
  BridgeStatus,
  InboxComment,
  PlatformId,
  PostDraft,
  SocialAccount,
} from "../api";
import { Icons } from "../platforms";
import type { EmbeddedBrowserState } from "./EmbeddedPlatformView";
import { PublishMatrix } from "./PublishMatrix";

const ActivityHeatmap = lazy(() => import("./ActivityHeatmap").then((m) => ({ default: m.ActivityHeatmap })));

export interface OverviewViewProps {
  lang: "zh" | "en";
  selectedAccounts: ReadonlyMap<PlatformId, SocialAccount>;
  accounts: SocialAccount[];
  drafts: PostDraft[];
  inbox: InboxComment[];
  approvals: ApprovalItem[];
  bridgeStatus: BridgeStatus | null;
  audit: AuditLogEntry[];
  busyKey: string | null;
  onSelectPlatform: (platform: PlatformId, accountId?: string) => void;
  onNavigate: (tab: "promo" | "inbox" | "approvals" | "settings") => void;
  onVerifyAccount: (accountId: string) => void;
  onSyncAccount: (accountId: string) => void;
  onVerifyAll: () => void;
  onOpenNewAccount: () => void;
}

export default function OverviewView(props: OverviewViewProps) {
  const {
    lang,
    accounts,
    approvals,
    drafts,
    inbox,
    audit,
    bridgeStatus,
    busyKey,
    onVerifyAll,
    onOpenNewAccount,
    onNavigate,
  } = props;
  const [analytics, setAnalytics] = useState(false);
  const zh = lang === "zh";
  const embeddedApi = typeof window !== "undefined" ? window.socialPilotDesktop?.embeddedBrowser : undefined;
  const [embeddedState, setEmbeddedState] = useState<EmbeddedBrowserState | null>(null);

  useEffect(() => {
    if (!embeddedApi) return;
    let active = true;
    embeddedApi
      .getState()
      .then((st) => {
        if (active) setEmbeddedState(st);
      })
      .catch(() => {});
    const off = embeddedApi.onStateChange((st) => {
      if (active) setEmbeddedState(st);
    });
    return () => {
      active = false;
      off?.();
    };
  }, [embeddedApi]);

  const real = accounts.filter((a) => !isDemoAccount(a));
  const connected = real.filter((a) => a.status === "connected").length;
  const published = drafts.filter((d) => d.status === "published").length;
  const blocked = inbox.filter((c) => c.injectionRisk).length;
  const runtime = new Set([...(bridgeStatus?.platforms ?? []), ...(embeddedState?.loadedPlatforms ?? [])]);
  const cards = [
    {
      tab: "settings",
      label: zh ? "已连接账号" : "Connected accounts",
      value: `${connected} / ${real.length}`,
    },
    {
      tab: "promo",
      label: zh ? "草稿 / 已发布" : "Drafts / Published",
      value: `${drafts.length - published} / ${published}`,
    },
    {
      tab: "approvals",
      label: zh ? "待审批" : "Pending approvals",
      value: approvals.filter((a) => a.status === "pending").length,
    },
    { tab: "inbox", label: zh ? "待回复" : "Needs reply", value: inbox.filter(needsReply).length },
  ] as const;
  const isBusy = !!busyKey;
  const c = zh
    ? {
        title: "总览",
        verifyAll: "全部校验",
        verifyingAll: "校验中…",
        addAccount: "添加账号",
        goPromo: "宣传工坊",
      }
    : {
        title: "Overview",
        verifyAll: "Verify all",
        verifyingAll: "Verifying…",
        addAccount: "Add account",
        goPromo: "Promo Studio",
      };
  return (
    <div className="mac-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
        </div>
        <div className="mac-row">
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy}
            onClick={onVerifyAll}
            aria-label={c.verifyAll}
          >
            <Icons.Refresh size={14} />
            <span>{busyKey === "verify-all" ? c.verifyingAll : c.verifyAll}</span>
          </button>
          <button
            type="button"
            className="mac-btn"
            disabled={isBusy}
            onClick={onOpenNewAccount}
            aria-label={c.addAccount}
          >
            <Plus size={14} />
            <span>{c.addAccount}</span>
          </button>
          <button
            type="button"
            className="mac-btn primary"
            onClick={() => onNavigate("promo")}
            aria-label={c.goPromo}
          >
            <Icons.Sparkles size={14} />
            <span>{c.goPromo}</span>
          </button>
        </div>
      </div>

      <section className="pro-summary" aria-label={c.title}>
        {cards.map((card) => (
          <button key={card.tab} className="kpi-tile" onClick={() => onNavigate(card.tab)}>
            <span className="kpi-tile-label">{card.label}</span>
            <strong className="kpi-tile-value">{card.value}</strong>
          </button>
        ))}
      </section>
      <PublishMatrix {...props} embedded={embeddedState} />
      <div className="mac-between">
        <button className="mac-btn subtle" aria-expanded={analytics} onClick={() => setAnalytics(!analytics)}>
          {analytics ? (zh ? "收起运营统计" : "Hide activity") : zh ? "展开运营统计" : "Show activity"}
        </button>
        <div className="mac-row">
          {blocked > 0 && (
            <button className="mac-btn subtle" onClick={() => onNavigate("inbox")}>
              <Icons.ShieldAlert size={14} />
              {zh ? `已拦截 ${blocked} 条` : `${blocked} blocked`}
            </button>
          )}
          <span className="mac-muted">
            {zh ? `活跃平台 ${runtime.size}` : `Active platforms: ${runtime.size}`}
          </span>
        </div>
      </div>
      {analytics && (
        <Suspense fallback={<span role="status">{zh ? "加载中…" : "Loading…"}</span>}>
          <span className="mac-muted">
            {zh
              ? `基于当前草稿和最近 ${audit.length} 条操作记录`
              : `Based on current drafts and the latest ${audit.length} activity records`}
          </span>
          <ActivityHeatmap audit={audit} drafts={drafts} lang={lang} />
        </Suspense>
      )}
    </div>
  );
}
