import OpenAI from "openai";

import type { AIProviderConfig, CategorizationResult } from "@/types";

import {
  buildCategorizationPrompt,
  parseCategorizationResponse,
  type AIProvider,
} from "../types";

export class OpenAIProvider implements AIProvider {
  async categorize(
    chatId: string,
    chatTitle: string,
    messagePreview: string,
    categories: string[],
    config: AIProviderConfig
  ): Promise<CategorizationResult> {
    if (!config.apiKey) {
      throw new Error("OpenAI API key is required");
    }

    const client = new OpenAI({ apiKey: config.apiKey });
    const { system, user } = buildCategorizationPrompt(
      chatTitle,
      messagePreview,
      categories
    );

    const response = await client.chat.completions.create({
      model: config.model || "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.1,
      response_format: { type: "json_object" },
    });

    const raw = response.choices[0]?.message?.content || "{}";
    const result = parseCategorizationResponse(raw, categories);

    return {
      chatId,
      category: result.category,
      confidence: result.confidence,
      summary: result.summary,
    };
  }
}
