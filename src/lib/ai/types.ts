import type { AIProviderConfig, CategorizationResult } from "@/types";

export interface AIProvider {
  categorize(
    chatId: string,
    chatTitle: string,
    messagePreview: string,
    categories: string[],
    config: AIProviderConfig
  ): Promise<CategorizationResult>;
}

/**
 * Build the categorization prompt sent to any AI provider.
 */
export function buildCategorizationPrompt(
  chatTitle: string,
  messagePreview: string,
  categories: string[]
): { system: string; user: string } {
  const system = `You are a chat categorization assistant. You will be given a chat conversation title and a preview of the messages. Categorize it into exactly one of the provided categories. Respond ONLY with a valid JSON object with these fields:
- "category": one of the provided category names (exact match)
- "confidence": a number between 0 and 1
- "summary": a one-sentence summary of what this conversation is about

Do NOT include any other text, markdown, or explanation.`;

  const user = `Categories: ${categories.join(", ")}

Chat title: "${chatTitle}"

Message preview:
${messagePreview}

Respond with JSON only:`;

  return { system, user };
}

/**
 * Parse a JSON response from the AI provider, handling common issues.
 */
export function parseCategorizationResponse(
  raw: string,
  categories: string[]
): { category: string; confidence: number; summary: string } {
  // Try to extract JSON from the response (handle markdown code blocks)
  let jsonStr = raw.trim();
  const jsonMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1].trim();
  }

  // Also try to find JSON object in the response
  const objMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (objMatch) {
    jsonStr = objMatch[0];
  }

  const parsed = JSON.parse(jsonStr);

  // Validate category is one of the allowed values
  let category = parsed.category || "Other";
  if (!categories.includes(category)) {
    // Try case-insensitive match
    const found = categories.find(
      (c) => c.toLowerCase() === category.toLowerCase()
    );
    category = found || "Other";
  }

  return {
    category,
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.5,
    summary: typeof parsed.summary === "string" ? parsed.summary : "",
  };
}
