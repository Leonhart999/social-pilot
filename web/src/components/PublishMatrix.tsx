import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { PlatformId, SocialAccount } from "../api";
import { formatPlatformName } from "../i18n";
import { PlatformIcon, PLATFORM_META } from "../platforms";
import { isDemoAccount, needsReply, platformOrder } from "../workspace";
import type { EmbeddedBrowserState } from "./EmbeddedPlatformView";
import type { OverviewViewProps } from "./OverviewView";

interface MatrixProps extends Pick<
  OverviewViewProps,
  | "accounts"
  | "approvals"
  | "drafts"
  | "inbox"
  | "lang"
  | "onSelectPlatform"
  | "onVerifyAccount"
  | "onSyncAccount"
  | "busyKey"
  | "bridgeStatus"
> {
  embedded: EmbeddedBrowserState | null;
}

export function PublishMatrix({
  accounts,
  approvals,
  drafts,
  inbox,
  lang,
  onSelectPlatform,
  onVerifyAccount,
  onSyncAccount,
  busyKey,
  bridgeStatus,
  embedded,
}: MatrixProps) {
  const [expanded, setExpanded] = useState<Partial<Record<PlatformId, boolean>>>({});
  const zh = lang === "zh";
  const labels = zh
    ? ["平台 / 账号", "状态", "页面 / 通道", "草稿", "已发布", "待回复", "待审批", "操作"]
    : ["Platform / account", "Status", "Runtime", "Drafts", "Published", "Replies due", "Pending", "Actions"];
  const status = zh
    ? { connected: "已连接", disconnected: "未连接", expired: "已过期", error: "异常" }
    : { connected: "Connected", disconnected: "Offline", expired: "Expired", error: "Error" };
  const counts = new Map<string, number[]>();
  function add(item: { platform: PlatformId; accountId?: string | null }, column: number) {
    for (const key of [item.platform, `${item.platform}:${item.accountId}`]) {
      const values = counts.get(key) ?? [0, 0, 0, 0];
      values[column]++;
      counts.set(key, values);
    }
  }
  drafts.forEach((d) => add(d, d.status === "published" ? 1 : 0));
  inbox.filter(needsReply).forEach((c) => add(c, 2));
  approvals.filter((a) => a.status === "pending").forEach((a) => add(a, 3));

  function runtime(a: SocialAccount) {
    if (isDemoAccount(a)) return zh ? "模拟" : "Demo";
    if (a.channel === "official_api") return "API";
    if (!window.socialPilotDesktop?.embeddedBrowser)
      return bridgeStatus?.platforms.includes(a.platform)
        ? zh
          ? "扩展在线"
          : "Bridge online"
        : zh
          ? "扩展离线"
          : "Bridge offline";
    const isolated = a.configJson?.isolatedPartition;
    const loaded = isolated ? embedded?.meta?.[`${a.platform}::${a.id}`] : embedded?.meta?.[a.platform];
    return loaded ? (zh ? "已打开" : "Open") : zh ? "未打开" : "Closed";
  }

  function row(pid: PlatformId, group: SocialAccount[], child?: SocialAccount) {
    const multi = !child && group.length > 1;
    const account = child ?? (multi ? undefined : group[0]);
    const open = expanded[pid] ?? false;
    const name = formatPlatformName(lang, pid);
    const connected = group.filter((a) => !isDemoAccount(a) && a.status === "connected").length;
    const tone =
      account && !isDemoAccount(account)
        ? account.status === "connected"
          ? "ok"
          : account.status === "error"
            ? "danger"
            : "warn"
        : "neutral";
    const values = counts.get(child ? `${pid}:${child.id}` : pid) ?? [0, 0, 0, 0];
    const toggle = () => setExpanded((prev) => ({ ...prev, [pid]: !open }));
    return (
      <tr key={child?.id ?? pid} className={child ? "matrix-child" : undefined}>
        <th scope="row">
          <button
            className="matrix-name"
            aria-expanded={multi ? open : undefined}
            onClick={multi ? toggle : () => onSelectPlatform(pid, account?.id)}
          >
            {multi && (open ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
            {!child && (
              <span style={{ color: pid === "x" ? "var(--text-1)" : PLATFORM_META[pid].accent }}>
                <PlatformIcon platform={pid} size={16} />
              </span>
            )}
            <span>
              {child ? child.displayName : name}
              {multi && ` (${group.length})`}
              {account && <small title={account.handle}>{account.handle}</small>}
            </span>
          </button>
        </th>
        <td title={account?.lastError ?? undefined}>
          <span className={`mac-pill ${tone}`}>
            {multi
              ? `${connected}/${group.length} ${status.connected}`
              : account
                ? isDemoAccount(account)
                  ? zh
                    ? "模拟"
                    : "Demo"
                  : status[account.status]
                : zh
                  ? "未配置"
                  : "Not set"}
          </span>
        </td>
        <td className="mac-muted">{account ? runtime(account) : "—"}</td>
        {values.map((n, i) => (
          <td key={i}>{n || "—"}</td>
        ))}
        <td>
          {account ? (
            <div className="matrix-actions">
              <button className="mac-btn sm" disabled={!!busyKey} onClick={() => onVerifyAccount(account.id)}>
                {zh ? "校验" : "Verify"}
              </button>
              <button
                className="mac-btn sm"
                disabled={!!busyKey || isDemoAccount(account) || account.status !== "connected"}
                onClick={() => onSyncAccount(account.id)}
              >
                {zh ? "同步" : "Sync"}
              </button>
            </div>
          ) : (
            <button className="mac-btn sm subtle" onClick={() => onSelectPlatform(pid)}>
              {multi ? (zh ? "管理" : "Manage") : zh ? "配置" : "Set up"}
            </button>
          )}
        </td>
      </tr>
    );
  }
  return (
    <section className="matrix-panel">
      <h2>{zh ? "跨平台发布矩阵" : "Publishing by account"}</h2>
      <div className="matrix-scroll">
        <table aria-label={zh ? "各平台账号状态" : "Account status by platform"}>
          <thead>
            <tr>
              {labels.map((label) => (
                <th scope="col" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {platformOrder.map((pid) => {
              const group = accounts.filter((a) => a.platform === pid);
              return (
                <Fragment key={pid}>
                  {row(pid, group)}
                  {group.length > 1 && expanded[pid] && group.map((a) => row(pid, group, a))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
