import { Video } from "lucide-react";
import { draftFields, formatPostBody, getPlatformRule } from "../../../../src/shared/platform-rules";
import { MESSAGES } from "../../i18n";
import { AvatarCircle, MediaPlaceholderStrip, TOKENS, renderHighlightedBody } from "./elements";
import { isVideoFirst } from "../embedded/shortcuts";
import type { PreviewModel } from "./model";

export function BrowserDraftPreview({
  title, body, mediaPaths, lang, meta, resolvedAuthor, cleanTags, nowLabel,
  bodyPlaceholder, titlePlaceholder, frameStyle, previewHeader,
}: PreviewModel) {
  const rule = getPlatformRule(meta.id);
  const labels = MESSAGES[lang].platforms[meta.id];
  const fields = draftFields(meta.id, title ?? null, body);
  const text = formatPostBody(meta.id, fields.body, cleanTags);
  const video = isVideoFirst(meta.id);
  const article = !video && rule.maxTitleLength !== null;
  const markdown = meta.id === "csdn" || meta.id === "juejin";
  const videoIdx = video ? mediaPaths.findIndex((file) => /\.(mp4|mov|mkv|webm|avi|flv|m4v)$/i.test(file)) : -1;
  const videoName = videoIdx >= 0 ? mediaPaths[videoIdx].split(/[\\/]/).pop() : undefined;
  const remainingMedia = video ? mediaPaths.filter((_, idx) => idx !== videoIdx) : mediaPaths;
  const titleTooLong = rule.maxTitleLength !== null && (fields.title?.length ?? 0) > rule.maxTitleLength;
  const headline = rule.maxTitleLength !== null && (article || fields.title) ? (
    <strong style={{ fontSize: article ? 19 : 15, color: titleTooLong ? TOKENS.danger : TOKENS.textPrimary }}>
      {fields.title || titlePlaceholder}
    </strong>
  ) : null;

  return (
    <div style={frameStyle}>
      {previewHeader(<span style={{ fontSize: 12, whiteSpace: "nowrap", color: text.length > rule.maxBodyLength ? TOKENS.danger : TOKENS.textSecondary }}>
        {text.length} / {rule.maxBodyLength}
      </span>)}
      <div style={{ display: "grid", gap: 12, padding: 16, overflowWrap: "anywhere" }}>
        {article && headline}
        <div style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13 }}>
          <AvatarCircle name={resolvedAuthor} accent={meta.accent} size={article ? 24 : 32} />
          <span>{resolvedAuthor}</span>
          <span style={{ color: TOKENS.textSecondary, fontSize: 12 }}>{nowLabel}</span>
        </div>
        {video && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: TOKENS.radiusMd, background: TOKENS.bgSubtle, fontSize: 13 }}>
            <Video size={24} aria-hidden="true" style={{ color: meta.accent, flexShrink: 0 }} />
            {videoName || (lang === "zh" ? "请在发布页选择视频" : "Select a video in the platform editor")}
          </div>
        )}
        {!article && headline}
        <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: article ? 1.8 : 1.6, color: text ? TOKENS.textPrimary : TOKENS.textMuted }}>
          {markdown ? text || bodyPlaceholder : renderHighlightedBody(text || bodyPlaceholder, TOKENS.accentText)}
        </div>
        {remainingMedia.length > 0 && (
          video ? (
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ fontSize: 12, color: TOKENS.textSecondary }}>
                {lang === "zh"
                  ? `另有 ${remainingMedia.length} 个附件需在网页手动添加`
                  : `${remainingMedia.length} additional attachment(s) to add manually on the site`}
              </div>
              <MediaPlaceholderStrip mediaPaths={remainingMedia} lang={lang} />
            </div>
          ) : (
            <MediaPlaceholderStrip mediaPaths={remainingMedia} lang={lang} />
          )
        )}
        <div style={{ borderTop: `1px solid ${TOKENS.borderSubtle}`, paddingTop: 10, color: TOKENS.textSecondary, fontSize: 12, lineHeight: 1.6 }}>
          {labels.description}
        </div>
      </div>
    </div>
  );
}
