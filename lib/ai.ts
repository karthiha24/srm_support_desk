export const AI_PROVIDER_NAMES = ["Victopia", "Gemini", "Other"] as const;

export type AiProviderName = (typeof AI_PROVIDER_NAMES)[number];

export const DEFAULT_AI_ADDRESSES: Record<
  Exclude<AiProviderName, "Other">,
  string
> = {
  Victopia: "https://llm.victopialabs.com/v1",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
};

export type AiProviderSummary = {
  name: string;
  model: string;
  hint: string;
  active: boolean;
};

export function isAiProviderName(value: unknown): value is AiProviderName {
  return (
    typeof value === "string" &&
    (AI_PROVIDER_NAMES as readonly string[]).includes(value)
  );
}

export function isHttpsAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed.startsWith("https://")) {
    return false;
  }

  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

export function normalizeAddress(value: string): string {
  return value.trim().replace(/\/+$/, "");
}
