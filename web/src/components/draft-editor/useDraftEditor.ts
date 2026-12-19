import type React from "react";
import { useEffect, useId, useMemo, useState } from "react";
import type { PlatformId } from "../../api";
import { PLATFORM_META } from "../../platforms";
import { MESSAGES } from "../../i18n";
import type { DraftEditorModalProps, DraftSavePatch } from "../DraftEditorModal";
import { normalizeTag, parseTagsInput, formatTagsInput, parseMediaPaths } from "./tags";
import { getEditorCopy } from "./copy";
import { useDraftCompliance } from "./useDraftCompliance";

export function useDraftEditor({
  open,
  draft = null,
  accounts,
  selectedAccounts,
  defaultPlatform = "xiaohongshu",
  locale,
  busy = false,
  onClose,
  onSave,
  onCreate,
  onDelete,
  onResubmit,
}: DraftEditorModalProps) {
  const isEditing = Boolean(draft);
  const t = MESSAGES[locale];
  const titleId = useId();

  const [platform, setPlatform] = useState<PlatformId>(draft?.platform ?? defaultPlatform);
  const [accountId, setAccountId] = useState<string>(draft?.accountId ?? "");
  const [title, setTitle] = useState(draft?.title ?? "");
  const [body, setBody] = useState(draft?.body ?? "");
  const [tagsInput, setTagsInput] = useState(formatTagsInput(draft?.tags ?? []));
  const [followUpComment, setFollowUpComment] = useState(draft?.followUpComment ?? "");
  const [mediaPathsText, setMediaPathsText] = useState((draft?.mediaPaths ?? []).join("\n"));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const platformAccounts = useMemo(
    () => accounts.filter((acc) => acc.platform === platform),
    [accounts, platform],
  );

  useEffect(() => {
    if (!open) return;
    const nextPlatform = draft?.platform ?? defaultPlatform;
    const matchingAccounts = accounts.filter((acc) => acc.platform === nextPlatform);
    setPlatform(nextPlatform);
    setAccountId(draft ? draft.accountId ?? "" : selectedAccounts?.get(nextPlatform)?.id ?? matchingAccounts[0]?.id ?? "");
    setTitle(draft?.title ?? "");
    setBody(draft?.body ?? "");
    setTagsInput(formatTagsInput(draft?.tags ?? []));
    setFollowUpComment(draft?.followUpComment ?? "");
    setMediaPathsText((draft?.mediaPaths ?? []).join("\n"));
    setConfirmDelete(false);
    setValidationError(null);
    // Intentionally omit `accounts` so background refreshes do not wipe unsaved edits;
    // accountId reconciliation is handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draft, defaultPlatform]);

  useEffect(() => {
    if (!open || isEditing) return;
    if (!platformAccounts.some((acc) => acc.id === accountId)) {
      setAccountId(selectedAccounts?.get(platform)?.id ?? platformAccounts[0]?.id ?? "");
    }
  }, [open, isEditing, platformAccounts, accountId, selectedAccounts, platform]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy, onClose]);

  const parsedTags = useMemo(() => parseTagsInput(tagsInput), [tagsInput]);
  const parsedMediaPaths = useMemo(() => parseMediaPaths(mediaPathsText), [mediaPathsText]);

  const { limits, titleLen, bodyLen, titleExceeded, titleNearLimit, bodyExceeded, bodyNearLimit, compliancePills } = useDraftCompliance(platform, title, body, locale, parsedTags);

  if (!open) return null;

  const copy = getEditorCopy(locale, draft);

  const togglePresetTag = (chip: string) => {
    const normalized = normalizeTag(chip);
    const exists = parsedTags.some((tag) => tag.toLowerCase() === normalized.toLowerCase());
    const nextTags = exists
      ? parsedTags.filter((tag) => tag.toLowerCase() !== normalized.toLowerCase())
      : [...parsedTags, normalized];
    setTagsInput(formatTagsInput(nextTags));
  };

  const buildPatch = (): DraftSavePatch => ({
    ...(!draft?.accountId && accountId ? { accountId } : {}),
    title: title.trim() ? title.trim() : null,
    body,
    tags: parsedTags,
    mediaPaths: parsedMediaPaths,
    followUpComment: followUpComment.trim() ? followUpComment.trim() : null,
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!body.trim()) {
      setValidationError(copy.bodyRequired);
      return;
    }
    setValidationError(null);

    const commonPatch = buildPatch();

    try {
      if (isEditing && draft && onSave) {
        await onSave(draft.id, commonPatch);
      } else if (!isEditing && onCreate) {
        await onCreate({
          platform,
          ...commonPatch,
        });
      }
    } catch {
      // Error notice is displayed by App; keep modal open with user input intact.
    }
  };

  const handleSaveAndResubmit = async () => {
    if (!draft || !onResubmit) return;
    if (!body.trim()) {
      setValidationError(copy.bodyRequired);
      return;
    }
    setValidationError(null);
    try {
      if (onSave) {
        await onSave(draft.id, buildPatch());
      }
      await onResubmit(draft.id);
    } catch {
      // Error notice is displayed by App.
    }
  };

  const handleDeleteClick = async () => {
    if (!draft || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await onDelete(draft.id);
    } catch {
      // Error notice is displayed by App.
    }
  };

  const meta = PLATFORM_META[platform];

  return {
    busy, onClose, titleId, handleSubmit,
    header: {
      draft, busy, onClose, isEditing, t, titleId, platform, copy, meta,
    },
    fields: {
      draft, locale, busy, isEditing, t, platform, setPlatform, accountId, setAccountId,
      title, setTitle, body, setBody, tagsInput, setTagsInput, followUpComment,
      setFollowUpComment, mediaPathsText, setMediaPathsText, validationError,
      platformAccounts, parsedTags, parsedMediaPaths, limits, titleLen, bodyLen,
      titleExceeded, titleNearLimit, bodyExceeded, bodyNearLimit, compliancePills, copy,
      togglePresetTag,
    },
    actions: {
      draft, busy, onClose, onDelete, onResubmit, isEditing, accountId, body, confirmDelete,
      setConfirmDelete, copy, handleSaveAndResubmit, handleDeleteClick,
    },
  };
}
