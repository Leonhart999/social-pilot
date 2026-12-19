import Anthropic from "@anthropic-ai/sdk";

export interface LlmClientOptions {
  apiKey?: string;
  baseURL?: string;
  primaryModel?: string;
  triageModel?: string;
  mockMode?: boolean;
}

export interface LlmJsonResult<T> {
  data: T;
  model: string;
  usedFallback: boolean;
}

const DEFAULT_PRIMARY_MODEL = "claude-opus-5-5";
const DEFAULT_TRIAGE_MODEL = "claude-haiku-5-5";

export class LlmClient {
  private client: Anthropic | null;
  readonly primaryModel: string;
  readonly triageModel: string;
  readonly mockMode: boolean;

  constructor(options: LlmClientOptions = {}) {
    this.primaryModel = options.primaryModel ?? process.env.SOCIAL_PILOT_PRIMARY_MODEL ?? DEFAULT_PRIMARY_MODEL;
    this.triageModel = options.triageModel ?? process.env.SOCIAL_PILOT_TRIAGE_MODEL ?? DEFAULT_TRIAGE_MODEL;
    const apiKey = options.apiKey ?? process.env.ANTHROPIC_API_KEY;
    this.mockMode = options.mockMode ?? !apiKey;
    this.client = this.mockMode
      ? null
      : new Anthropic({
          apiKey,
          baseURL: options.baseURL ?? process.env.ANTHROPIC_BASE_URL,
        });
  }

  private extractText(message: Anthropic.Message): string {
    if (message.stop_reason === "refusal") {
      throw new Error("Model declined request with stop_reason=refusal");
    }
    return message.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();
  }

  private parseJsonFromText<T>(raw: string): T {
    const trimmed = raw.trim();
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      const greedy = trimmed.match(/```(?:json)?\s*([\s\S]*)```/i);
      if (greedy?.[1]) {
        try {
          return JSON.parse(greedy[1].trim()) as T;
        } catch {
          // Fall through to non-greedy fence match.
        }
      }
      const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fenced?.[1]) {
        return JSON.parse(fenced[1].trim()) as T;
      }
      throw new SyntaxError("Unable to parse JSON from model response");
    }
  }

  async completeJson<T>(params: {
    tier: "primary" | "triage";
    system: string;
    user: string;
    fallback: () => T;
    maxTokens?: number;
  }): Promise<LlmJsonResult<T>> {
    const model = params.tier === "primary" ? this.primaryModel : this.triageModel;
    if (this.mockMode || !this.client) {
      return { data: params.fallback(), model: `${model}:mock`, usedFallback: true };
    }

    try {
      const stream = this.client.messages.stream({
        model,
        max_tokens: params.maxTokens ?? (params.tier === "primary" ? 8192 : 1024),
        thinking: { type: "adaptive" },
        output_config: {
          effort: params.tier === "primary" ? "medium" : "low",
        },
        system: params.system,
        messages: [{ role: "user", content: params.user }],
      });
      const finalMessage = await stream.finalMessage();
      const text = this.extractText(finalMessage);
      return {
        data: this.parseJsonFromText<T>(text),
        model,
        usedFallback: false,
      };
    } catch {
      return {
        data: params.fallback(),
        model: `${model}:fallback`,
        usedFallback: true,
      };
    }
  }
}
