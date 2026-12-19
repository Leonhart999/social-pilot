import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import type { OverviewViewProps } from "./OverviewView";
import { Icons, PLATFORM_META, PlatformIcon } from "../platforms";
import { MESSAGES } from "../i18n";
import { isDemoAccount, needsReply, platformOrder } from "../workspace";

export function CreatorHome({
  lang,
  accounts,
  selectedAccounts,
  drafts,
  inbox,
  approvals,
  onNavigate,
  onSelectPlatform,
  onOpenNewAccount,
  busyKey,
}: OverviewViewProps) {
  const zh = lang === "zh";
  const platforms = MESSAGES[lang].platforms;
  const linked = platformOrder.map((platform) => {
    const list = accounts.filter((a) => a.platform === platform && !isDemoAccount(a));
    const connected = list.filter((a) => a.status === "connected");
    const active = list.find((a) => a.id === selectedAccounts.get(platform)?.id) ?? connected[0] ?? list[0];
    const comments = inbox.filter(
      (c) => c.platform === platform && c.accountId === active?.id && needsReply(c),
    ).length;
    const count = drafts.filter(
      (d) => d.platform === platform && d.accountId === active?.id && d.status !== "published",
    ).length;
    return { platform, list, active, comments, count };
  });
  const ready = linked
    .filter((p) => p.active)
    .sort((a, b) => Number(b.active.status === "connected") - Number(a.active.status === "connected"));
  const pending = approvals.filter((a) => a.status === "pending").length;
  const replies = inbox.filter(needsReply).length;
  return (
    <div className="creator-home mac-stack">
      <div className="page-header">
        <h1 className="page-title">{zh ? "我的平台" : "My platforms"}</h1>
        <div className="mac-row">
          <button className="mac-btn" disabled={!!busyKey} onClick={onOpenNewAccount}>
            <Plus size={15} />
            {zh ? "添加账号" : "Add account"}
          </button>
          <button className="mac-btn primary" onClick={() => onNavigate("promo")}>
            <Icons.Sparkles size={15} />
            {zh ? "创作" : "Create"}
          </button>
        </div>
      </div>
      <div className="creator-tasks">
        <button onClick={() => onNavigate("inbox")}>
          <Icons.Inbox size={17} />
          {zh ? "待回复" : "Needs reply"}
          <strong>{replies}</strong>
          <ChevronRight size={15} />
        </button>
        <button onClick={() => onNavigate("approvals")}>
          <Icons.ShieldCheck size={17} />
          {zh ? "待确认" : "Review"}
          <strong>{pending}</strong>
          <ChevronRight size={15} />
        </button>
      </div>
      {ready.length > 0 && (
        <section className="creator-grid">
          {ready.map(({ platform, list, active, comments, count }) => (
            <button key={platform} className="creator-tile" onClick={() => onSelectPlatform(platform)}>
              <span className="mac-between">
                <span className="mac-row">
                  <span
                    className="platform-mark"
                    style={{ color: platform === "x" ? "var(--text-1)" : PLATFORM_META[platform].accent }}
                  >
                    <PlatformIcon platform={platform} size={20} />
                  </span>
                  <strong>{platforms[platform].name}</strong>
                </span>
                <span className={`mac-pill ${active.status === "connected" ? "ok" : "warn"}`}>
                  {active.status === "connected" ? (zh ? "已连接" : "Connected") : zh ? "去登录" : "Sign in"}
                </span>
              </span>
              <span className="account-caption">
                {active.displayName || active.handle}
                {list.length > 1 && (zh ? ` · ${list.length} 个账号` : ` · ${list.length} accounts`)}
              </span>
              <span className="mac-between mac-muted">
                <span>
                  {[
                    comments && (zh ? `${comments} 条待回复` : `${comments} to reply`),
                    count && (zh ? `${count} 篇草稿` : `${count} drafts`),
                  ]
                    .filter(Boolean)
                    .join(" · ") || (zh ? "暂无待办" : "All clear")}
                </span>
                <ArrowRight size={16} />
              </span>
            </button>
          ))}
        </section>
      )}
      {ready.length < linked.length && (
        <section className="mac-stack-sm">
          <h2>
            {ready.length
              ? zh
                ? "其他平台"
                : "Other platforms"
              : zh
                ? "选择平台开始使用"
                : "Choose a platform to get started"}
          </h2>
          <div className={`creator-grid ${ready.length ? "compact" : ""}`}>
            {linked
              .filter((p) => !p.active)
              .map(({ platform }) => (
                <button className="creator-add" key={platform} onClick={() => onSelectPlatform(platform)}>
                  <span
                    style={{ color: platform === "x" ? "var(--text-1)" : PLATFORM_META[platform].accent }}
                  >
                    <PlatformIcon platform={platform} size={19} />
                  </span>
                  {platforms[platform].name}
                  <Plus size={15} />
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
