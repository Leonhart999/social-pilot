import type { Hono } from "hono";
import { z } from "zod";
import type { SocialPilotService } from "../../core/service.js";
import type { EmbeddedBrowserAdapter, PlatformId } from "../../shared/types.js";
import { PlatformEnum, DesktopOpenSchema, DesktopAccountKeySchema, DesktopNavigateSchema, DesktopZoomSchema, DesktopReadPageSchema, DesktopScreenshotSchema, DesktopInteractSchema, DesktopEvaluateSchema, DesktopReplyCommentSchema, DesktopFillSchema } from "../schemas.js";
import { parseBody } from "./http.js";
import { evaluatePostGuardrails } from "../../shared/guardrails.js";
import { isSimulatedAccount } from "../../providers/base.js";
import { draftFields, requiresBrowserHandoff, draftLengthErrors } from "../../shared/platform-rules.js";

export function registerEmbeddedRoutes(app: Hono, service: SocialPilotService, embeddedAdapter?: EmbeddedBrowserAdapter): void {
  app.get("/api/desktop/embedded/state", (c) => {
    if (!embeddedAdapter) {
      return c.json({ available: false, state: null });
    }
    return c.json({ available: true, state: embeddedAdapter.getState() });
  });

  app.post("/api/desktop/embedded/:platform/open", async (c) => {
    if (!embeddedAdapter) {
      return c.json({ ok: false, error: "Desktop embedded browser is not active." }, 503);
    }
    const platformParsed = PlatformEnum.safeParse(c.req.param("platform"));
    if (!platformParsed.success) {
      return c.json({ ok: false, error: "Unsupported platform" }, 400);
    }
    const parsed = await parseBody(c, DesktopOpenSchema, "desktop open payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    const res = parsed.data.accountKey
      ? await embeddedAdapter.openPlatform(platformParsed.data, parsed.data.url, parsed.data.accountKey)
      : await embeddedAdapter.openPlatform(platformParsed.data, parsed.data.url);
    return c.json(res, res.ok ? 200 : 422);
  });

  app.post("/api/desktop/embedded/:platform/check-auth", async (c) => {
    if (!embeddedAdapter) {
      return c.json({ ok: false, loggedIn: false, error: "Desktop embedded browser is not active." }, 503);
    }
    const platformParsed = PlatformEnum.safeParse(c.req.param("platform"));
    if (!platformParsed.success) {
      return c.json({ ok: false, loggedIn: false, error: "Unsupported platform" }, 400);
    }
    const parsed = await parseBody(c, DesktopAccountKeySchema, "desktop check-auth payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    const accountKey = c.req.query("accountKey") ?? parsed.data.accountKey;
    const res = accountKey
      ? await embeddedAdapter.checkAuth(platformParsed.data, accountKey)
      : await embeddedAdapter.checkAuth(platformParsed.data);
    return c.json(res, res.ok ? 200 : 422);
  });

  app.post("/api/desktop/embedded/:platform/sync-comments", async (c) => {
    if (!embeddedAdapter) {
      return c.json({ ok: false, comments: [], error: "Desktop embedded browser is not active." }, 503);
    }
    const platformParsed = PlatformEnum.safeParse(c.req.param("platform"));
    if (!platformParsed.success) {
      return c.json({ ok: false, comments: [], error: "Unsupported platform" }, 400);
    }
    if (!embeddedAdapter.syncComments) {
      return c.json({ ok: false, comments: [], error: "Embedded comment sync is not supported." }, 501);
    }
    const parsed = await parseBody(c, DesktopAccountKeySchema, "desktop sync-comments payload", true);
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
    const accountKey = c.req.query("accountKey") ?? parsed.data.accountKey;
    const res = accountKey
      ? await embeddedAdapter.syncComments(platformParsed.data, accountKey)
      : await embeddedAdapter.syncComments(platformParsed.data);
    return c.json(res, res.ok ? 200 : 422);
  });

  app.post("/api/desktop/embedded/:platform/fill", async (c) => {
    if (!embeddedAdapter) {
      return c.json({ ok: false, error: "Desktop embedded browser is not active." }, 503);
    }
    const platformParsed = PlatformEnum.safeParse(c.req.param("platform"));
    if (!platformParsed.success) {
      return c.json({ ok: false, error: "Unsupported platform" }, 400);
    }
    const parsed = await parseBody(c, DesktopFillSchema, "desktop fill payload");
    if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);

    const platform = platformParsed.data;
    const input = parsed.data;
    const draftRecord = input.draftId ? service.store.drafts.get(input.draftId) : undefined;
    if (input.draftId && !draftRecord) {
      return c.json({ ok: false, error: `Draft not found: ${input.draftId}` }, 404);
    }
    if (draftRecord && draftRecord.platform !== platform) {
      return c.json(
        { ok: false, error: `Draft ${draftRecord.id} belongs to ${draftRecord.platform}, not ${platform}.` },
        400
      );
    }

    const manual = requiresBrowserHandoff(platform);
    if (draftRecord) {
      const account = draftRecord.accountId ? service.store.accounts.get(draftRecord.accountId) : undefined;
      if (!account || account.platform !== platform) {
        return c.json({ ok: false, error: "Draft account is unavailable." }, 400);
      }
      const owner = service.resolveAccountKey(account);
      if (input.accountKey && input.accountKey !== owner) {
        return c.json({ ok: false, error: "Draft belongs to another browser session." }, 400);
      }
      if (manual && isSimulatedAccount(account)) {
        return c.json({ ok: false, error: "Simulated accounts cannot fill the real browser." }, 422);
      }
      if (owner !== "default") input.accountKey = owner;
    }
    const fields = draftFields(
      platform,
      input.title !== undefined ? input.title : draftRecord?.title ?? null,
      input.body ?? draftRecord?.body ?? ""
    );
    const tags = input.tags ?? draftRecord?.tags ?? [];
    const origFields = draftRecord ? draftFields(platform, draftRecord.title, draftRecord.body) : null;
    const draftOverridden = Boolean(
      draftRecord &&
        origFields &&
        (fields.title !== origFields.title ||
          fields.body !== origFields.body ||
          tags.length !== draftRecord.tags.length ||
          tags.some((t, idx) => t !== draftRecord.tags[idx]))
    );
    if (manual) {
      if (input.autoSubmit || draftRecord?.approvalTier === "L2_BLOCKED") {
        return c.json({ ok: false, error: "Only unblocked drafts can be filled for manual review." }, 422);
      }
      const [violation] = draftLengthErrors(platform, fields.title, fields.body, tags);
      if (violation) return c.json({ ok: false, error: violation }, 422);
      const guard = evaluatePostGuardrails({
        platform,
        title: fields.title,
        body: fields.body,
        tags,
        customBannedWords: service.getDefaultPersona().bannedWords,
      });
      if (guard.tier === "L2_BLOCKED") {
        const reason =
          guard.warnings.join("; ") ||
          guard.injectionReasons.join("; ") ||
          "Post content was blocked by guardrails.";
        return c.json({ ok: false, error: reason }, 422);
      }
    }
    if (input.openIfNeeded !== false) {
      const opened = input.accountKey
        ? await embeddedAdapter.openPlatform(platform, undefined, input.accountKey)
        : await embeddedAdapter.openPlatform(platform);
      if (!opened.ok) {
        return c.json({ ok: false, error: opened.error ?? "Failed to open platform page." }, 422);
      }
    }

    const fillPayload = {
      ...fields,
      tags,
      mediaPaths: input.mediaPaths !== undefined ? input.mediaPaths : draftRecord?.mediaPaths ?? [],
      coverPath: input.coverPath ?? null,
      cover43Path: input.cover43Path ?? null,
      category: input.category ?? null,
      copyright: input.copyright ?? "original",
      sourceUrl: input.sourceUrl ?? null,
      autoSubmit: Boolean(input.autoSubmit),
    };
    const fillRes = input.accountKey
      ? await embeddedAdapter.fillDraft(platform, fillPayload, input.accountKey)
      : await embeddedAdapter.fillDraft(platform, fillPayload);

    if (manual && fillRes.ok) {
      fillRes.submitted = false;
      if (!fillRes.bodyFilled && (draftRecord || fields.body)) {
        return c.json({ ...fillRes, ok: false, error: "The post body was not filled. Check the editor and retry." }, 422);
      }
    }
    if (draftRecord && !draftOverridden && fillRes.ok && (fillRes.titleFilled || fillRes.bodyFilled || fillRes.mediaInjected || fillRes.submitted)) {
      const now = new Date().toISOString();
      const nextStatus = fillRes.submitted ? "published" : "draft_pushed";
      service.store.drafts.update({
        ...draftRecord,
        status: nextStatus,
        externalUrl: fillRes.url ?? draftRecord.externalUrl,
        publishedAt: fillRes.submitted ? now : draftRecord.publishedAt,
        updatedAt: now,
      });
      if (nextStatus === "draft_pushed") {
        for (const appr of service.store.approvalQueue.list()) {
          if (appr.targetId === draftRecord.id && appr.actionType === "publish_post" && appr.status === "pending") {
            service.store.approvalQueue.update({
              ...appr,
              status: "executed",
              payloadJson: { ...appr.payloadJson, handoff: true },
              decidedAt: now,
              executedAt: now,
            });
          }
        }
      }
    }

    return c.json(fillRes, fillRes.ok ? 200 : 422);
  });

  app.post("/api/desktop/embedded/hide", async (c) => {
    if (!embeddedAdapter) {
      return c.json({ ok: false, error: "Desktop embedded browser is not active." }, 503);
    }
    if (!embeddedAdapter.hide) {
      return c.json({ ok: false, error: "Embedded hide is not supported." }, 501);
    }
    const res = await embeddedAdapter.hide();
    return c.json(res, res.ok ? 200 : 422);
  });

  const registerEmbeddedAction = <T extends { accountKey?: string }>(
    actionPath: string,
    schema: z.ZodType<T>,
    allowEmpty: boolean,
    capabilityName: string,
    run: (adapter: EmbeddedBrowserAdapter, platform: PlatformId, data: T, accountKey?: string) => Promise<{ ok: boolean; error?: string } | null>
  ) => {
    app.post(`/api/desktop/embedded/:platform/${actionPath}`, async (c) => {
      if (!embeddedAdapter) {
        return c.json({ ok: false, error: "Desktop embedded browser is not active." }, 503);
      }
      const platformParsed = PlatformEnum.safeParse(c.req.param("platform"));
      if (!platformParsed.success) {
        return c.json({ ok: false, error: "Unsupported platform" }, 400);
      }
      const parsed = await parseBody(c, schema, `desktop ${actionPath} payload`, allowEmpty);
      if (!parsed.ok) return c.json({ error: parsed.error, issues: parsed.issues }, 400);
      const accountKey = c.req.query("accountKey") ?? parsed.data.accountKey;
      const res = await run(embeddedAdapter, platformParsed.data, parsed.data, accountKey);
      if (res === null) {
        return c.json({ ok: false, error: `Embedded ${capabilityName} is not supported.` }, 501);
      }
      return c.json(res, res.ok ? 200 : 422);
    });
  };

  registerEmbeddedAction("navigate", DesktopNavigateSchema, false, "navigate", async (ad, p, d, k) =>
    ad.navigate ? ad.navigate(p, d.url, k) : null
  );
  registerEmbeddedAction("reload", DesktopAccountKeySchema, true, "reload", async (ad, p, _d, k) =>
    ad.reload ? ad.reload(p, k) : null
  );
  registerEmbeddedAction("go-back", DesktopAccountKeySchema, true, "go-back", async (ad, p, _d, k) =>
    ad.goBack ? ad.goBack(p, k) : null
  );
  registerEmbeddedAction("go-forward", DesktopAccountKeySchema, true, "go-forward", async (ad, p, _d, k) =>
    ad.goForward ? ad.goForward(p, k) : null
  );
  registerEmbeddedAction("zoom", DesktopZoomSchema, false, "zoom", async (ad, p, d, k) =>
    ad.setZoom ? ad.setZoom(p, d.factor, k) : null
  );
  registerEmbeddedAction("hibernate", DesktopAccountKeySchema, true, "hibernate", async (ad, p, _d, k) =>
    ad.hibernate ? ad.hibernate(p, k) : null
  );
  registerEmbeddedAction("reply-comment", DesktopReplyCommentSchema, false, "reply-comment", async (ad, p, d, k) =>
    ad.replyComment
      ? ad.replyComment(
          p,
          {
            externalPostId: d.externalPostId,
            externalCommentId: d.externalCommentId,
            authorName: d.authorName,
          },
          d.replyText,
          k
        )
      : null
  );
  registerEmbeddedAction("read", DesktopReadPageSchema, true, "read", async (ad, p, d, k) => {
    if (!ad.readPage) return null;
    const { accountKey: _ignored, ...options } = d;
    return ad.readPage(p, options, k);
  });
  registerEmbeddedAction("screenshot", DesktopScreenshotSchema, true, "screenshot", async (ad, p, d, k) => {
    if (!ad.captureScreenshot) return null;
    const { accountKey: _ignored, ...options } = d;
    return ad.captureScreenshot(p, options, k);
  });
  registerEmbeddedAction("interact", DesktopInteractSchema, false, "interact", async (ad, p, d, k) => {
    if (!ad.interact) return null;
    const { accountKey: _ignored, ...action } = d;
    return ad.interact(p, action, k);
  });
  registerEmbeddedAction("evaluate", DesktopEvaluateSchema, false, "evaluate", async (ad, p, d, k) =>
    ad.evaluate ? ad.evaluate(p, d.script, k) : null
  );
}
