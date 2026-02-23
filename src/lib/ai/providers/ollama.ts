import type { AIProviderConfig, CategorizationResult } from "@/types";

import {
  buildCategorizationPrompt,
  parseCategorizationResponse,
  type AIProvider,
} from "../types";

const DEFAULT_OLLAMA_ENDPOINT = "http://localhost:11434";

export class OllamaProvider implements AIProvider {
  async categorize(
    chatId: string,
    chatTitle: string,
    messagePreview: string,
    categories: string[],
    config: AIProviderConfig
  ): Promise<CategorizationResult> {
    const endpoint = config.endpoint || DEFAULT_OLLAMA_ENDPOINT;
    const { system, user } = buildCategorizationPrompt(
      chatTitle,
      messagePreview,
      categories
    );

    const response = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model || "llama3.2",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        stream: false,
        format: {
          type: "object",
          properties: {
            category: {
              type: "string",
              enum: categories,
            },
            confidence: {
              type: "number",
            },
            summary: {
              type: "string",
            },
          },
          required: ["category", "confidence", "summary"],
        },
        options: {
          temperature: 0.1,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const raw = data.message?.content || "{}";
    const parsed = parseCategorizationResponse(raw, categories);

    return {
      chatId,
      category: parsed.category,
      confidence: parsed.confidence,
      summary: parsed.summary,
    };
  }
}

/**
 * List available models from Ollama.
 */
export async function listOllamaModels(
  endpoint?: string
): Promise<Array<{ name: string; size: number; modified_at: string }>> {
  const base = endpoint || DEFAULT_OLLAMA_ENDPOINT;

  const response = await fetch(`${base}/api/tags`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to connect to Ollama at ${base}`);
  }

  const data = await response.json();
  return data.models || [];
}
