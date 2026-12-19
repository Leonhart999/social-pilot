

interface ReadablePayload {
  title: string | null;
  body: string | null;
  replyText: string | null;
  followUpComment: string | null;
  originalComment: string | null;
  tags: string[];
}

function readStringField(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

export function extractReadablePayload(payload: Record<string, unknown>): ReadablePayload {
  const title = readStringField(payload, ["title", "postTitle", "externalPostTitle"]);
  const body = readStringField(payload, ["body", "content", "text"]);
  const replyText = readStringField(payload, ["replyText", "reply", "suggestedReply"]);
  const followUpComment = readStringField(payload, ["followUpComment"]);
  const originalComment = readStringField(payload, ["commentBody", "originalComment", "commentText"]);
  const rawTags = payload.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    : [];
  return { title, body, replyText, followUpComment, originalComment, tags };
}
