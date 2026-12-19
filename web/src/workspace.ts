import type { ApprovalItem, InboxComment, PlatformId, PostDraft, SocialAccount } from "./api";
import { ALL_PLATFORMS, formatPostBody, requiresBrowserHandoff } from "../../src/shared/platform-rules";

export function draftText(draft: PostDraft) {
  const { platform, title, body, tags } = draft;
  const text = requiresBrowserHandoff(platform)
    ? formatPostBody(platform, body, tags)
    : [body, tags.map((tag) => `#${tag.replace(/^#+/, "")}`).join(" ")].filter(Boolean).join("\n\n");
  return [title, text].filter(Boolean).join("\n\n");
}

const pinned: PlatformId[] = ["bilibili", "xiaohongshu", "zhihu", "wechat_mp"];
export const platformOrder: PlatformId[] = [
  ...pinned,
  ...ALL_PLATFORMS.filter((id) => !pinned.includes(id) && id !== "x" && id !== "bluesky"),
  "x", "bluesky",
];

export function isDemoAccount(account: SocialAccount) {
  return account.configJson?.demo === true || account.configJson?.simulate === true;
}

export function needsReply(comment: InboxComment) {
  return ["new", "triaged", "reply_pending_approval", "reply_handoff"].includes(comment.status);
}

export function deliveryLabel(item: ApprovalItem, zh: boolean) {
  if (item.status !== "executed") return null;
  if (item.payloadJson.handoff) {
    const remaining = [
      item.payloadJson.needsTitle && (zh ? "标题" : "title"),
      item.payloadJson.needsMedia && (zh ? "附件" : "media"),
    ].filter(Boolean).join(zh ? "和" : " and ");
    if (remaining) return zh
      ? `正文已填入，请在网页核对并补充${remaining}后发布。`
      : `Body filled. Review and add the ${remaining} on the site before posting.`;
    if (item.actionType === "publish_post") {
      return zh ? "已填入网页，请核对后发布" : "Filled in browser. Review and publish.";
    }
    if (item.payloadJson.delivery === "reply_handoff") {
      return zh ? "回复已填入共享标签页，请核对后发送。" : "Reply filled in the shared tab. Review and send it there.";
    }
    if (item.payloadJson.replyCopied) {
      return zh ? "回复已复制，请在评论页找到原评论，粘贴并发送。" : "Reply copied. Find the original comment, paste and send.";
    }
    return zh ? "已打开评论页，请在平台发送回复" : "Comment page opened. Send the reply on the platform.";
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
