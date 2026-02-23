import type { AIProviderConfig, CategorizationResult, ChatMessage } from "@/types";

import type { AIProvider } from "./types";
import { GeminiProvider } from "./providers/gemini";
import { OllamaProvider } from "./providers/ollama";
import { OpenAIProvider } from "./providers/openai";

const MAX_PREVIEW_MESSAGES = 6;
const MAX_PREVIEW_CHARS = 2000;

/**
 * Get the right AI provider instance based on config.
 */
function getProvider(config: AIProviderConfig): AIProvider {
  switch (config.provider) {
    case "openai":
      return new OpenAIProvider();
    case "gemini":
      return new GeminiProvider();
    case "ollama":
      return new OllamaProvider();
    default:
      throw new Error(`Unknown AI provider: ${config.provider}`);
  }
}

/**
 * Build a text preview of a conversation for categorization.
 * Takes the first N messages and truncates to a reasonable length.
 */
export function buildMessagePreview(messages: ChatMessage[]): string {
  const preview = messages
    .slice(0, MAX_PREVIEW_MESSAGES)
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n\n");

  if (preview.length > MAX_PREVIEW_CHARS) {
    return preview.slice(0, MAX_PREVIEW_CHARS) + "...";
  }

  return preview;
}

/**
 * Categorize a single chat.
 */
export async function categorizeChat(
  chatId: string,
  chatTitle: string,
  messages: ChatMessage[],
  categories: string[],
  config: AIProviderConfig
): Promise<CategorizationResult> {
  const provider = getProvider(config);
  const preview = buildMessagePreview(messages);

  return provider.categorize(chatId, chatTitle, preview, categories, config);
}

/**
 * Categorize multiple chats with progress reporting.
 * Returns results as they complete and calls onProgress for each.
 */
export async function categorizeBatch(
  chats: Array<{
    id: string;
    title: string;
    messages: ChatMessage[];
  }>,
  categories: string[],
  config: AIProviderConfig,
  onProgress?: (completed: number, total: number) => void
): Promise<CategorizationResult[]> {
  const results: CategorizationResult[] = [];
  let completed = 0;

  // Process sequentially to avoid rate limits
  for (const chat of chats) {
    try {
      const result = await categorizeChat(
        chat.id,
        chat.title,
        chat.messages,
        categories,
        config
      );
      results.push(result);
    } catch (error) {
      console.error(`Failed to categorize chat "${chat.title}":`, error);
      results.push({
        chatId: chat.id,
        category: "Other",
        confidence: 0,
        summary: "Categorization failed",
      });
    }

    completed++;
    onProgress?.(completed, chats.length);
  }

  return results;
}
