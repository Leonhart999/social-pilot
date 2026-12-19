import type React from "react";
import type { PlatformId } from "../../api";
import { PLATFORM_META, PlatformIcon } from "../../platforms";
import type { PlatformPreviewProps } from "../PlatformPreview";
import { TOKENS } from "./elements";

const PLATFORM_ZH_NAMES: Record<PlatformId, string> = {
  x: "X (Twitter)",
  bluesky: "Bluesky",
  xiaohongshu: "小红书",
  zhihu: "知乎",
  bilibili: "哔哩哔哩",
  wechat_mp: "微信公众号",
};

export function createPreviewModel({
  platform,
  title,
  body,
  tags = [],
  mediaPaths = [],
  authorName,
  authorHandle,
  lang,
}: PlatformPreviewProps) {
  const meta = PLATFORM_META[platform];
  const platformLabel = lang === "zh" ? PLATFORM_ZH_NAMES[platform] : meta.name;
  const resolvedAuthor =
    authorName?.trim() || (lang === "zh" ? "SocialPilot 创作者" : "SocialPilot Creator");
  const resolvedHandle =
    authorHandle?.trim() ||
    (platform === "bluesky" ? "@creator.bsky.social" : "@socialpilot");
  const normalizedHandle = resolvedHandle.startsWith("@")
    ? resolvedHandle
    : `@${resolvedHandle}`;
  const cleanTags = tags.map((t) => t.replace(/^#+/, "").trim()).filter(Boolean);
  const bodyPlaceholder =
    lang === "zh" ? "正文预览" : "Post preview";
  const titlePlaceholder =
    lang === "zh" ? "未填写标题" : "Untitled post";
  const nowLabel = lang === "zh" ? "刚刚" : "Just now";

  const frameStyle: React.CSSProperties = {
    background: TOKENS.bgCard,
    border: `1px solid ${TOKENS.borderSubtle}`,
    borderRadius: TOKENS.radiusLg,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };

  const previewHeader = (rightSlot?: React.ReactNode) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        padding: "8px 12px",
        background: TOKENS.bgSubtle,
        borderBottom: `1px solid ${TOKENS.borderSubtle}`,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          fontSize: 11,
          fontWeight: 600,
          color: TOKENS.textSecondary,
        }}
      >
        <span
          style={{
            color:
              platform === "x"
                ? "var(--platform-x-fg)"
                : platform === "zhihu"
                  ? TOKENS.accentText
                  : meta.accent,
            display: "inline-flex",
          }}
        >
          <PlatformIcon platform={platform} size={13} />
        </span>
        <span>{platformLabel}</span>
      </div>
      {rightSlot}
    </div>
  );

  return {
    title, body, mediaPaths, lang, meta, resolvedAuthor, normalizedHandle, cleanTags,
    bodyPlaceholder, titlePlaceholder, nowLabel, frameStyle, previewHeader,
  };
}

export type PreviewModel = ReturnType<typeof createPreviewModel>;
