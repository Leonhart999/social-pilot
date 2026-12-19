import {
type SocialAccount
} from "../../api";

export function getAccountStripStatus(
  isZh: boolean,
  status?: SocialAccount["status"] | null
): { label: string; cls: "ok" | "warn" | "danger" | "neutral" } {
  if (status === "connected") {
    return { label: isZh ? "已连接" : "Connected", cls: "ok" };
  }
  if (status === "expired") {
    return { label: isZh ? "已过期" : "Expired", cls: "warn" };
  }
  if (status === "error") {
    return { label: isZh ? "异常" : "Error", cls: "danger" };
  }
  return { label: isZh ? "未连接" : "Disconnected", cls: "neutral" };
}

export function getCreatorDraftStatus(isZh: boolean, status: string): string {
  const map: Record<string, [string, string]> = {
    draft: ["草稿", "Draft"],
    pending_approval: ["待你确认", "Ready to Review"],
    published: ["已发布", "Published"],
    draft_pushed: ["已转交平台，未发布", "Transferred, not published"],
    failed: ["发送失败", "Failed"],
    rejected: ["已取消", "Cancelled"],
  };
  const pair = map[status];
  if (!pair) return status;
  return isZh ? pair[0] : pair[1];
}

export function getCreatorInboxStatus(isZh: boolean, status: string): string {
  const map: Record<string, [string, string]> = {
    new: ["新评论", "New"],
    triaged: ["AI 已草拟回复", "Reply Drafted"],
    reply_handoff: ["待在平台发送", "Send on platform"],
    reply_pending_approval: ["待你确认回复", "Reply Pending"],
    replied: ["已回复", "Replied"],
    blocked: ["已自动拦截", "Auto-Blocked"],
    ignored: ["已忽略", "Ignored"],
  };
  const pair = map[status];
  if (!pair) return status;
  return isZh ? pair[0] : pair[1];
}
