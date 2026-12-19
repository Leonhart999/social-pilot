import type { PlatformId, PostDraft, SocialAccount } from "../api";
import type { Locale } from "../i18n";
import { useDraftEditor } from "./draft-editor/useDraftEditor";
import { DraftEditorHeader } from "./draft-editor/DraftEditorHeader";
import { DraftEditorFields } from "./draft-editor/DraftEditorFields";
import { DraftEditorActions } from "./draft-editor/DraftEditorActions";

export interface DraftSavePatch {
  accountId?: string;
  title?: string | null;
  body: string;
  tags: string[];
  mediaPaths: string[];
  followUpComment?: string | null;
}

export interface DraftCreatePayload extends DraftSavePatch {
  platform: PlatformId;
}

export interface DraftEditorModalProps {
  open: boolean;
  draft?: PostDraft | null;
  accounts: SocialAccount[];
  selectedAccounts?: ReadonlyMap<PlatformId, SocialAccount>;
  defaultPlatform?: PlatformId;
  locale: Locale;
  busy?: boolean;
  onClose: () => void;
  onSave?: (id: string, patch: DraftSavePatch) => void | Promise<void>;
  onCreate?: (payload: DraftCreatePayload) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
  onResubmit?: (id: string) => void | Promise<void>;
}

export function DraftEditorModal(props: DraftEditorModalProps) {
  const editor = useDraftEditor(props);
  if (!editor) return null;
  const { busy, onClose, titleId, handleSubmit, header, fields, actions } = editor;
  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(0, 0, 0, 0.44)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{
          width: "100%",
          maxWidth: 680,
          maxHeight: "92vh",
          overflowY: "auto",
          background: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.28)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <DraftEditorHeader {...header} />
        <form onSubmit={handleSubmit} style={{ padding: "16px 20px 20px" }}>
          <div className="mac-stack-sm" style={{ gap: 14 }}>
            <DraftEditorFields {...fields} />
            <DraftEditorActions {...actions} />
          </div>
        </form>
      </div>
    </div>
  );
}

export default DraftEditorModal;
