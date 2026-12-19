import { X } from "lucide-react";
import { PlatformIcon } from "../../platforms";
import { translateStatus } from "../../i18n";
import type { useDraftEditor } from "./useDraftEditor";

type Props = NonNullable<ReturnType<typeof useDraftEditor>>["header"];

export function DraftEditorHeader({
  draft, busy, onClose, isEditing, t, titleId, platform, copy, meta,
}: Props) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "16px 20px",
        borderBottom: "1px solid var(--border)",
      }}
    >
      <div className="mac-row" style={{ gap: 12 }}>
        <span
          className="platform-squircle"
          style={{
            background: platform === "x" ? "var(--platform-x-tint)" : meta.tintLight,
            color: platform === "x" ? "var(--platform-x-fg)" : meta.accent,
          }}
        >
          <PlatformIcon platform={platform} size={18} />
        </span>
        <div>
          <div className="mac-row" style={{ gap: 8 }}>
            <h2
              id={titleId}
              style={{ margin: 0, fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}
            >
              {isEditing ? copy.titleEdit : copy.titleCreate}
            </h2>
            {draft && (
              <span className="mac-pill neutral">{translateStatus(t, draft.status)}</span>
            )}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
            {t.platforms[platform].name}
          </div>
        </div>
      </div>

      <button
        type="button"
        className="icon-btn"
        aria-label={t.dismiss}
        disabled={busy}
        onClick={onClose}
      >
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}
