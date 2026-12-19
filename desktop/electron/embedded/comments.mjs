import { clipboard } from "electron";

export async function syncCommentsInView(platform, wc, cfg) {
  try {
    const comments = await wc.executeJavaScript(`(() => {
        const cfg = ${JSON.stringify({
          platform,
          itemSelectors: cfg.commentItemSelectors || [],
          authorSelectors: cfg.commentAuthorSelectors || [],
          bodySelectors: cfg.commentBodySelectors || [],
        })};
        const results = [];
        const seen = new Set();
        const items = [];
        for (const sel of cfg.itemSelectors) {
          try {
            document.querySelectorAll(sel).forEach((n) => items.push(n));
          } catch {}
        }
        const isSelfAuthoredItem = (item) => {
          try {
            if (
              item.querySelector(
                '.up-icon, .up-tag, .bili-comment-up-icon, [class*="up-tag"], [class*="author-tag"], [class*="is-up"], [class*="is-author"], [data-is-up="true"]'
              )
            ) {
              return true;
            }
            const badges = item.querySelectorAll('span, i, em, [class*="badge"], [class*="tag"], [class*="label"]');
            for (const b of badges) {
              const txt = (b.textContent || "").trim();
              if (/^(up|up主|作者|博主|答主|author)$/i.test(txt)) {
                return true;
              }
            }
          } catch {}
          return false;
        };
        const receivedAt = new Date().toISOString();
        for (const item of items.slice(0, 50)) {
          if (isSelfAuthoredItem(item)) continue;
          let body = "";
          for (const sel of cfg.bodySelectors) {
            const b = item.querySelector(sel);
            if (b && (b.innerText || b.textContent || "").trim()) {
              body = (b.innerText || b.textContent || "").trim().slice(0, 1500);
              break;
            }
          }
          if (!body) continue;
          let authorName = "Unknown";
          for (const sel of cfg.authorSelectors) {
            const a = item.querySelector(sel);
            if (a && (a.textContent || "").trim()) {
              authorName = (a.textContent || "")
                .trim()
                .replace(/\s*(UP主|UP|作者|Author)\s*$/i, "")
                .trim()
                .slice(0, 80);
              break;
            }
          }
          const key = authorName + "|" + body;
          if (seen.has(key)) continue;
          seen.add(key);
          results.push({
            platform: cfg.platform,
            externalCommentId: "emb-" + cfg.platform + "-" + Math.abs(key.split("").reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)),
            externalPostId: location.href,
            externalPostTitle: (document.title || "").trim().slice(0, 160),
            authorHandle: authorName,
            authorName,
            body,
            receivedAt,
          });
        }
        return results;
      })()`);
    return { ok: true, comments: Array.isArray(comments) ? comments : [] };
  } catch (err) {
    return { ok: false, comments: [], error: err instanceof Error ? err.message : String(err) };
  }
}

export async function handOffReply(manager, platform, url, replyText, accountKey) {
  const openRes = await manager.openPlatform(platform, url, accountKey);
  if (!openRes.ok) {
    return { ok: false, error: openRes.error || "Failed to open platform page." };
  }
  if (typeof replyText === "string" && replyText.trim() && clipboard?.writeText) {
    try {
      clipboard.writeText(replyText);
    } catch {
      // Ignore clipboard errors in restricted environments.
    }
  }
  return { ok: true, mode: "embedded_handoff", url: openRes.url || url };
}
