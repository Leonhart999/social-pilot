import type { PlatformId } from "../api";
import { createPreviewModel } from "./preview/model";
import { XPreview } from "./preview/XPreview";
import { BlueskyPreview } from "./preview/BlueskyPreview";
import { RedNotePreview } from "./preview/RedNotePreview";
import { ZhihuPreview } from "./preview/ZhihuPreview";
import { BilibiliPreview } from "./preview/BilibiliPreview";
import { WechatPreview } from "./preview/WechatPreview";
import { BrowserDraftPreview } from "./preview/BrowserDraftPreview";

export interface PlatformPreviewProps {
  platform: PlatformId;
  title?: string | null;
  body: string;
  tags?: string[];
  mediaPaths?: string[];
  authorName?: string;
  authorHandle?: string;
  lang: "zh" | "en";
}

export function PlatformPreview(props: PlatformPreviewProps) {
  const model = createPreviewModel(props);
  switch (props.platform) {
    case "x": return <XPreview {...model} />;
    case "bluesky": return <BlueskyPreview {...model} />;
    case "xiaohongshu": return <RedNotePreview {...model} />;
    case "zhihu": return <ZhihuPreview {...model} />;
    case "bilibili": return <BilibiliPreview {...model} />;
    case "wechat_mp": return <WechatPreview {...model} />;
    default: return <BrowserDraftPreview {...model} />;
  }
}

export default PlatformPreview;
