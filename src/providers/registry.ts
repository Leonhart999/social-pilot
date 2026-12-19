import type { PlatformId } from "../shared/types.js";
import { PLATFORM_RULES } from "../shared/platform-rules.js";
import type { SocialProvider } from "./base.js";
import type { BridgeWsHub } from "./bridge-hub.js";
import { BrowserBridgeProvider } from "./browser-bridge-provider.js";
import { OfficialBlueskyProvider } from "./official-bluesky.js";
import { OfficialWeChatMpProvider } from "./official-wechat-mp.js";
import { OfficialXProvider } from "./official-x.js";

export class ProviderRegistry {
  private providers = new Map<PlatformId, SocialProvider>();

  register(provider: SocialProvider): void {
    this.providers.set(provider.platform, provider);
  }

  get(platform: PlatformId): SocialProvider {
    const p = this.providers.get(platform);
    if (!p) {
      throw new Error(`No provider registered for platform: ${platform}`);
    }
    return p;
  }

  list(): SocialProvider[] {
    return [...this.providers.values()];
  }
}

export function createDefaultProviderRegistry(bridgeHub: BridgeWsHub): ProviderRegistry {
  const registry = new ProviderRegistry();
  registry.register(new OfficialXProvider());
  registry.register(new OfficialBlueskyProvider());
  registry.register(new OfficialWeChatMpProvider());
  for (const rule of Object.values(PLATFORM_RULES)) {
    if (rule.defaultChannel === "browser_bridge") {
      registry.register(new BrowserBridgeProvider(rule.platform, bridgeHub));
    }
  }
  return registry;
}
