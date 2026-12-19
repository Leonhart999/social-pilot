import type { SocialAccount, InboxComment } from "../api";
import { useInbox } from "./inbox/useInbox";
import { InboxToolbar } from "./inbox/InboxToolbar";
import { CommentList } from "./inbox/CommentList";

export interface InboxViewProps {
  lang: "zh" | "en";
  uiMode?: "creator" | "pro";
  accounts: SocialAccount[];
  inbox: InboxComment[];
  busyKey: string | null;
  onTriageAll: (autoExecuteL0: boolean) => Promise<void>;
  onTriageOne: (id: string) => Promise<void>;
  onUpdateComment: (id: string, patch: { status?: string; manualReply?: string }) => Promise<void>;
  onReview: () => void;
  autoExecuteL0: boolean;
  onSyncAccount: (accountId: string) => Promise<void>;
}

export { TestCommentForm } from "./inbox/TestCommentForm";

export function InboxView(props: InboxViewProps) {
  const { toolbar, comments } = useInbox(props);
  return (
    <div className="mac-stack">
      <InboxToolbar {...toolbar} />
      <CommentList {...comments} />
    </div>
  );
}

export default InboxView;
