import { useMemo } from "react";
import type { PlatformId } from "../../api";
import type { Locale } from "../../i18n";

interface PlatformComplianceSpec {
  titleMax: number | null;
  bodyMax: number;
  supportsTitle: boolean;
  warnUrlInBody?: boolean;
  draftBoxOnly?: boolean;
}

const PLATFORM_LIMITS: Record<PlatformId, PlatformComplianceSpec> = {
  x: { titleMax: null, bodyMax: 280, supportsTitle: false, warnUrlInBody: true },
  bluesky: { titleMax: null, bodyMax: 300, supportsTitle: false },
  xiaohongshu: { titleMax: 20, bodyMax: 1000, supportsTitle: true },
  zhihu: { titleMax: 100, bodyMax: 20000, supportsTitle: true },
  bilibili: { titleMax: 80, bodyMax: 2000, supportsTitle: true },
  wechat_mp: { titleMax: 64, bodyMax: 20000, supportsTitle: true, draftBoxOnly: true },
};

export function useDraftCompliance(platform: PlatformId, title: string, body: string, locale: Locale) {
  const limits = PLATFORM_LIMITS[platform];
  const titleLen = title.trim().length;
  const bodyLen = body.length;
  const titleExceeded = limits.titleMax !== null && titleLen > limits.titleMax;
  const titleNearLimit =
    limits.titleMax !== null && !titleExceeded && titleLen >= Math.floor(limits.titleMax * 0.85);
  const bodyExceeded = bodyLen > limits.bodyMax;
  const bodyNearLimit = !bodyExceeded && bodyLen >= Math.floor(limits.bodyMax * 0.85);
  const hasUrlInBody = /https?:\/\/\S+/i.test(body);

  const compliancePills = useMemo(() => {
    const pills: Array<{ tone: "ok" | "warn" | "danger" | "neutral"; text: string }> = [];
    if (locale === "zh") {
      if (limits.titleMax !== null) {
        if (titleExceeded) {
          pills.push({
            tone: "danger",
            text: `标题超出上限（已写 ${titleLen} / ${limits.titleMax} 字）`,
          });
        } else if (titleNearLimit) {
          pills.push({
            tone: "warn",
            text: `标题快到上限了（已写 ${titleLen} / ${limits.titleMax} 字）`,
          });
        }
      }
      if (bodyExceeded) {
        pills.push({
          tone: "danger",
          text: `正文超出字数限制（${bodyLen} / ${limits.bodyMax}）`,
        });
      } else if (bodyNearLimit) {
        pills.push({
          tone: "warn",
          text: `正文接近上限（${bodyLen} / ${limits.bodyMax}）`,
        });
      }
      if (limits.warnUrlInBody && hasUrlInBody) {
        pills.push({
          tone: "warn",
          text: "正文含链接可能限流",
        });
      }
      if (limits.draftBoxOnly) {
        pills.push({
          tone: "neutral",
          text: "仅推送至草稿箱",
        });
      }
    } else {
      if (limits.titleMax !== null) {
        if (titleExceeded) {
          pills.push({
            tone: "danger",
            text: `Title over limit (${titleLen} / ${limits.titleMax})`,
          });
        } else if (titleNearLimit) {
          pills.push({
            tone: "warn",
            text: `Title near limit (${titleLen} / ${limits.titleMax})`,
          });
        }
      }
      if (bodyExceeded) {
        pills.push({
          tone: "danger",
          text: `Body over limit (${bodyLen} / ${limits.bodyMax})`,
        });
      } else if (bodyNearLimit) {
        pills.push({
          tone: "warn",
          text: `Body near limit (${bodyLen} / ${limits.bodyMax})`,
        });
      }
      if (limits.warnUrlInBody && hasUrlInBody) {
        pills.push({
          tone: "warn",
          text: "Links may reduce reach",
        });
      }
      if (limits.draftBoxOnly) {
        pills.push({
          tone: "neutral",
          text: "Draft Box only",
        });
      }
    }
    return pills;
  }, [
    locale,
    limits,
    titleLen,
    bodyLen,
    titleExceeded,
    titleNearLimit,
    bodyExceeded,
    bodyNearLimit,
    hasUrlInBody,
  ]);

  return { limits, titleLen, bodyLen, titleExceeded, titleNearLimit, bodyExceeded, bodyNearLimit, compliancePills };
}
