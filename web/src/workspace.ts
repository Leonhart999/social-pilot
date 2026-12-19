import type { ApprovalItem, InboxComment, PlatformId, SocialAccount } from "./api";

export const platformOrder: PlatformId[] = ["bilibili", "xiaohongshu", "zhihu", "wechat_mp", "x", "bluesky"];

export function isDemoAccount(account: SocialAccount) {
  return account.configJson?.demo === true || account.configJson?.simulate === true;
}

export function needsReply(comment: InboxComment) {
  return ["new", "triaged", "reply_pending_approval", "reply_handoff"].includes(comment.status);
}

export function deliveryLabel(item: ApprovalItem, zh: boolean) {
  if (item.status !== "executed") return null;
  if (item.payloadJson.handoff) {
    return item.actionType === "publish_post"
      ? zh
        ? "已填入网页，请核对后发布"
        : "Filled in browser. Review and publish."
      : zh
        ? "已打开评论页，请在平台发送回复"
        : "Comment page opened. Send the reply on the platform.";
  }
  switch (item.payloadJson.delivery) {
    case "draft_pushed":
      return zh ? "已转交平台，尚未发布" : "Transferred to platform, not published";
    case "simulated":
      return zh ? "模拟完成，未实际发送" : "Simulated, not sent";
    case "published":
      return zh ? "已发布" : "Published";
    case "replied":
      return zh ? "已回复" : "Replied";
    default:
      return zh ? "已执行" : "Executed";
  }
}
