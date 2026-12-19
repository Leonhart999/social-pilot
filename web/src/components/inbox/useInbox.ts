import { useMemo, useState } from "react";
import type { PlatformId } from "../../api";
import { needsReply } from "../../workspace";
import type { InboxViewProps } from "../InboxView";
import { CREATOR_COPY, PRO_COPY } from "./labels";
import type { StatusFilter } from "./labels";

export function useInbox({
  lang,
  uiMode = "creator",
  accounts,
  inbox,
  busyKey,
  onTriageAll,
  onTriageOne,
  onUpdateComment,
  onReview, autoExecuteL0,
  onSyncAccount,
}: InboxViewProps) {
  const isPro = uiMode === "pro";
  const c = isPro ? PRO_COPY[lang] : CREATOR_COPY[lang];
  const proCopy = PRO_COPY[lang];
  const creatorCopy = CREATOR_COPY[lang];
  const isBusy = busyKey !== null;

  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<PlatformId | "all">("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [injectionOnly, setInjectionOnly] = useState(false);
  const [creatorFilter, setCreatorFilter] = useState<"pending" | "replied" | "all">("pending");
  const [syncAccountId, setSyncAccountId] = useState<string>("");

  // Per-comment manual reply draft text
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const effectiveSyncAccountId = syncAccountId || accounts[0]?.id || "";

  const sortedInbox = useMemo(
    () =>
      inbox
        .slice()
        .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()),
    [inbox]
  );

  const injectionCount = useMemo(
    () => inbox.filter((item) => item.injectionRisk).length,
    [inbox]
  );

  const filteredComments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedInbox.filter((item) => {
      if (platformFilter !== "all" && item.platform !== platformFilter) return false;
      if (!isPro && creatorFilter === "pending" && !needsReply(item)) return false;
      if (!isPro && creatorFilter === "replied" && item.status !== "replied") return false;
      if (isPro && statusFilter !== "all" && item.status !== statusFilter) return false;
      if (injectionOnly && !item.injectionRisk) return false;
      if (q) {
        const hay = [
          item.body,
          item.authorName,
          item.authorHandle,
          item.externalPostTitle ?? "",
          item.suggestedReply ?? "",
          item.category ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sortedInbox, platformFilter, statusFilter, injectionOnly, search, isPro, creatorFilter]);

  const sentimentTone = (sentiment: string | null) => {
    const s = (sentiment ?? "").toLowerCase();
    if (s === "positive") return "ok";
    if (s === "negative") return "danger";
    return "neutral";
  };

  const statusTone = (status: string) => {
    if (status === "replied") return "ok";
    if (status === "blocked") return "danger";
    if (status === "new" || status === "triaged" || status === "reply_pending_approval" || status === "reply_handoff") return "warn";
    return "neutral";
  };

  const showBlockedFilterButton = isPro && (injectionCount > 0 || injectionOnly);

  return {
    toolbar: {
      lang, accounts, inbox, busyKey, onTriageAll, autoExecuteL0, onSyncAccount, isPro, c,
      proCopy, isBusy, search, setSearch, platformFilter, setPlatformFilter, statusFilter,
      setStatusFilter, injectionOnly, setInjectionOnly, creatorFilter, setCreatorFilter,
      setSyncAccountId, effectiveSyncAccountId, injectionCount, showBlockedFilterButton,
    },
    comments: {
      lang, accounts, onTriageOne, onUpdateComment, onReview, isPro, c, proCopy, creatorCopy,
      isBusy, replyDrafts, setReplyDrafts, filteredComments, sentimentTone, statusTone,
    },
  };
}
