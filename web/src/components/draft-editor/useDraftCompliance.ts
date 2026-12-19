import { useMemo } from "react";
import type { PlatformId } from "../../api";
import type { Locale } from "../../i18n";
import { draftFields, formatPostBody, getPlatformRule, requiresBrowserHandoff } from "../../../../src/shared/platform-rules";

export function useDraftCompliance(platform: PlatformId, title: string, body: string, locale: Locale, tags: string[]) {
  const rule = getPlatformRule(platform);
  const manual = requiresBrowserHandoff(platform);
  const limits = useMemo(() => ({
    titleMax: rule.maxTitleLength,
    bodyMax: rule.maxBodyLength,
    supportsTitle: rule.maxTitleLength !== null,
    warnUrlInBody: Boolean(rule.linkWarning),
    draftBoxOnly: rule.draftOnlyByDefault && !manual,
  }), [rule, manual]);
  const titleLen = title.trim().length;
  const effectiveBody = draftFields(platform, title, body).body;
  const bodyLen = formatPostBody(platform, effectiveBody, tags).length;
  const titleExceeded = limits.titleMax !== null && titleLen > limits.titleMax;
  const titleNearLimit =
    limits.titleMax !== null && !titleExceeded && titleLen >= Math.floor(limits.titleMax * 0.85);
  const bodyExceeded = bodyLen > limits.bodyMax;
  const bodyNearLimit = !bodyExceeded && bodyLen >= Math.floor(limits.bodyMax * 0.85);
  const hasUrlInBody = /https?:\/\/\S+/i.test(effectiveBody);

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
          text: manual ? "发布前请核对平台外链规则" : "正文含链接可能限流",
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
          text: manual ? "Check the site's link policy" : "Links may reduce reach",
        });
      }
      if (limits.draftBoxOnly) {
        pills.push({
          tone: "neutral",
          text: "Draft Box only",
        });
      }
    }
    if (manual) {
      pills.push({ tone: "neutral", text: locale === "zh"
        ? (limits.supportsTitle ? "网页填写后手动发布" : "标题并入正文，网页填写后手动发布")
        : (limits.supportsTitle ? "Review and post on site" : "Title included in body · Post on site") });
    }
    return pills;
  }, [
    manual,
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
