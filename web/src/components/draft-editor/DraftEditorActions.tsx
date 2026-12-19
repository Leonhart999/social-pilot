import type { useDraftEditor } from "./useDraftEditor";

type Props = NonNullable<ReturnType<typeof useDraftEditor>>["actions"];

export function DraftEditorActions({
  draft, busy, onClose, onDelete, onResubmit, isEditing, accountId, body, confirmDelete,
  setConfirmDelete, copy, handleSaveAndResubmit, handleDeleteClick,
}: Props) {
  return (
    <div
      className="mac-between"
      style={{
        paddingTop: 12,
        marginTop: 4,
        borderTop: "1px solid var(--border)",
      }}
    >
      <div className="mac-row">
        {isEditing && draft && onDelete && (
          <>
            <button
              type="button"
              className="mac-btn danger"
              disabled={busy}
              onClick={handleDeleteClick}
            >
              {confirmDelete ? copy.confirmDelete : copy.deleteDraft}
            </button>
            {confirmDelete && (
              <button
                type="button"
                className="mac-btn subtle"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
              >
                {copy.cancelDelete}
              </button>
            )}
          </>
        )}
      </div>

      <div className="mac-row">
        {isEditing && draft && accountId && onResubmit && ["draft", "failed", "rejected"].includes(draft.status) && (
          <button
            type="button"
            className="mac-btn ok"
            disabled={busy || !body.trim()}
            onClick={() => void handleSaveAndResubmit()}
          >
            {copy.resubmit}
          </button>
        )}
        <button
          type="button"
          className="mac-btn"
          disabled={busy}
          onClick={onClose}
        >
          {copy.cancel}
        </button>
        <button
          type="submit"
          className="mac-btn primary"
          disabled={busy || !body.trim()}
        >
          {busy ? copy.saving : isEditing ? copy.save : copy.create}
        </button>
      </div>
    </div>
  );
}
