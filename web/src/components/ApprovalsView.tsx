import type { PostDraft, SocialAccount, ApprovalItem, InboxComment } from "../api";
import { useApprovals } from "./approvals/useApprovals";
import { ApprovalToolbar } from "./approvals/ApprovalToolbar";
import { ApprovalList } from "./approvals/ApprovalList";

export interface ApprovalsViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
  approvals: ApprovalItem[];
  accounts: SocialAccount[];
  drafts: PostDraft[];
  inbox: InboxComment[];
  busyKey: string | null;
  onApprove: (id: string, note?: string, overrideReplyText?: string) => Promise<void>;
  onReject: (id: string, note?: string) => Promise<void>;
  onBatchDecide: (ids: string[], decision: "approve" | "reject", note?: string) => Promise<void>;
  onRetry: (id: string) => Promise<void>;
}

export function ApprovalsView(props: ApprovalsViewProps) {
  const { toolbar, items } = useApprovals(props);
  return (
    <div className="mac-stack">
      <ApprovalToolbar {...toolbar} />
      <ApprovalList {...items} />
    </div>
  );
}

export default ApprovalsView;
