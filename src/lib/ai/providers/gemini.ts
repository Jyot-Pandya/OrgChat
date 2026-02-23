import { GoogleGenerativeAI } from "@google/generative-ai";

import type { AIProviderConfig, CategorizationResult } from "@/types";

import {
  buildCategorizationPrompt,
  parseCategorizationResponse,
  type AIProvider,
} from "../types";

export class GeminiProvider implements AIProvider {
  async categorize(
    chatId: string,
    chatTitle: string,
    messagePreview: string,
    categories: string[],
    config: AIProviderConfig
  ): Promise<CategorizationResult> {
    if (!config.apiKey) {
      throw new Error("Gemini API key is required");
    }

    const genAI = new GoogleGenerativeAI(config.apiKey);
    const model = genAI.getGenerativeModel({
      model: config.model || "gemini-1.5-flash",
    });

    const { system, user } = buildCategorizationPrompt(
      chatTitle,
      messagePreview,
      categories
    );

    const result = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: `${system}\n\n${user}` }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });

    const raw = result.response.text();
    const parsed = parseCategorizationResponse(raw, categories);

    return {
      chatId,
      category: parsed.category,
      confidence: parsed.confidence,
      summary: parsed.summary,
    };
  }
}
