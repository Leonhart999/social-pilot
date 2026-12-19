import { requiresBrowserHandoff, draftLengthErrors } from "../../../../src/shared/platform-rules";
import { formatErrorMessage, formatWarningText } from "../../i18n";
import { api } from "../../api";
import { isDemoAccount } from "../../workspace";
import type { useEmbeddedBrowserSession } from "./useEmbeddedBrowserSession";

type Session = ReturnType<typeof useEmbeddedBrowserSession>;

export function createBrowserActions({
  selectedDraft, account, platform, onNotify, isZh, setWorking, effectiveSessionKey,
  onRefreshData, setHibernated,
}: Session["actions"], bridge: NonNullable<Session["bridge"]>) {
  const lang = isZh ? "zh" : "en";
  const demoBlockedMessage = isZh
    ? "模拟账号仅用于本地演练，不可填入真实浏览器，请先切换为真实账号。"
    : "Demo accounts are for local simulation only and cannot fill the real browser. Switch to a real account first.";

  const handleFillDraft = async () => {
    if (account && isDemoAccount(account)) {
      onNotify(demoBlockedMessage);
      return;
    }
    if (selectedDraft && (!account || selectedDraft.platform !== platform || selectedDraft.accountId !== account.id)) {
      onNotify(isZh ? "请切换到草稿所属账号。" : "Switch to the account that owns this draft.");
      return;
    }
    if (!selectedDraft) {
      onNotify(isZh ? "当前平台还没有草稿，先去「发新内容」写一条吧。" : "No draft for this platform yet.");
      return;
    }
    if (requiresBrowserHandoff(platform)) {
      const [violation] = draftLengthErrors(platform, selectedDraft.title, selectedDraft.body, selectedDraft.tags);
      if (selectedDraft.approvalTier === "L2_BLOCKED" || violation) {
        onNotify(violation ? formatWarningText(lang, violation)
          : isZh ? "草稿已被拦截，请先修改。" : "Edit the blocked draft before filling.");
        return;
      }
    }
    setWorking(true);
    try {
      const res = await bridge.fillDraft(
        platform,
        {
          title: selectedDraft.title,
          body: selectedDraft.body,
          tags: selectedDraft.tags,
          mediaPaths: selectedDraft.mediaPaths,
        },
        effectiveSessionKey
      );
      if (!res.ok) {
        onNotify(res.error ? formatErrorMessage(lang, res.error, true) : (isZh ? "填入失败" : "Fill failed"));
        return;
      }
      const parts: string[] = [];
      if (res.mediaInjected && res.mediaInjected > 0) {
        parts.push(isZh ? `注入 ${res.mediaInjected} 个文件` : `injected ${res.mediaInjected} file(s)`);
      }
      if (res.titleFilled) parts.push(isZh ? "已填标题" : "title filled");
      if (res.bodyFilled) parts.push(isZh ? "已填正文" : "body filled");
      if (requiresBrowserHandoff(platform) && res.bodyFilled) {
        if (selectedDraft.title && !res.titleFilled) parts.push(isZh ? "请补填标题" : "add the title manually");
        if ((selectedDraft.mediaPaths?.length ?? 0) > (res.mediaInjected ?? 0)) {
          parts.push(isZh ? "请在网页核对并补充附件" : "check and add remaining media on the site");
        }
      }

      if (parts.length > 0) {
        onNotify(
          isZh
            ? `已自动处理：${parts.join("、")}，请在页面核对后点击发布。`
            : `Done: ${parts.join(", ")}. Review and publish.`
        );
      } else {
        onNotify(
          isZh
            ? "未在当前页面找到可填写的输入框，请先点上方快捷入口进入发布页。"
            : "No editable composer found on this page. Open the publish page first."
        );
      }
    } finally {
      setWorking(false);
    }
  };

  const handleInjectMedia = async () => {
    if (account && isDemoAccount(account)) {
      onNotify(demoBlockedMessage);
      return;
    }
    setWorking(true);
    try {
      const picked = await bridge.pickFiles(requiresBrowserHandoff(platform) ? "video" : "any");
      if (!picked.ok || picked.canceled || !picked.paths.length) return;
      const res = await bridge.fillDraft(platform, { mediaPaths: picked.paths }, effectiveSessionKey);
      if (res.mediaInjected && res.mediaInjected > 0) {
        onNotify(
          isZh
            ? `已注入 ${res.mediaInjected} 个本地视频/图片到上传框。`
            : `Injected ${res.mediaInjected} local media file(s).`
        );
      } else {
        const rawErr = res.error || res.mediaReason;
        onNotify(
          rawErr
            ? formatErrorMessage(lang, rawErr, true)
            : (isZh
                ? "当前页面未检测到上传框，请先切到发布/投稿页面再试。"
                : "No file upload input detected on this page.")
        );
      }
    } finally {
      setWorking(false);
    }
  };

  const handleSyncComments = async () => {
    setWorking(true);
    try {
      const res = await bridge.syncComments(platform, effectiveSessionKey);
      if (!res.ok) {
        onNotify(res.error ? formatErrorMessage(lang, res.error, true) : (isZh ? "抓取评论失败" : "Failed to read comments"));
        return;
      }
      if (!res.comments.length) {
        onNotify(
          isZh
            ? "当前页面未抓到评论，请先切到「评论管理」或具体作品页。"
            : "No visible comments found on this page."
        );
        return;
      }
      const normAuthor = (value?: string | null) =>
        (value ?? "").trim().replace(/^@+/, "").toLowerCase();
      const selfKeys = new Set(
        [normAuthor(account?.handle), normAuthor(account?.displayName)].filter(
          (v) => v && v !== "unknown"
        )
      );
      let added = 0;
      let skippedSelf = 0;
      for (const c of res.comments.slice(0, 20)) {
        if (selfKeys.has(normAuthor(c.authorHandle)) || selfKeys.has(normAuthor(c.authorName))) {
          skippedSelf += 1;
          continue;
        }
        try {
          const ingestRes = await api.ingestComment({
            platform,
            accountId: account?.id,
            externalCommentId: c.externalCommentId,
            externalPostId: c.externalPostId,
            externalPostTitle: c.externalPostTitle,
            authorHandle: c.authorHandle,
            authorName: c.authorName,
            body: c.body,
          });
          if (ingestRes && "skipped" in ingestRes && ingestRes.skipped) {
            skippedSelf += 1;
          } else {
            added += 1;
          }
        } catch {
          // Skip duplicates or validation errors.
        }
      }
      if (onRefreshData) await onRefreshData();
      onNotify(
        isZh
          ? skippedSelf > 0
            ? `已从当前页面同步 ${added} 条粉丝评论（已过滤 ${skippedSelf} 条本人回复）。`
            : `已从当前页面同步 ${added} 条评论到工作台。`
          : skippedSelf > 0
            ? `Synced ${added} fan comment(s) (filtered ${skippedSelf} self-authored).`
            : `Synced ${added} comment(s) from this page.`
      );
    } finally {
      setWorking(false);
    }
  };

  const handleHibernate = async () => {
    await bridge.hibernate(platform, effectiveSessionKey);
    setHibernated(true);
    onNotify(isZh ? "页面已休眠释放内存，登录状态已保留。" : "Page hibernated; sign-in preserved.");
  };
  return { handleFillDraft, handleInjectMedia, handleSyncComments, handleHibernate };
}
