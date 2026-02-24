import type { ChatImport, ChatMessage } from "@/types";

// Raw Gemini Takeout activity record
interface GeminiActivityRecord {
  header: string;
  title: string;
  titleUrl?: string;
  time: string;
  products?: string[];
  subtitles?: Array<{ name: string; value: string }>;
  safeHtmlItem?: Array<{ html: string }>;
  attachmentInfo?: Array<{ url: string; name: string }>;
}

/**
 * Strip HTML tags and decode HTML entities to extract plain text.
 */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Check if a record is a Gemini/Bard activity (not another Google product).
 */
function isGeminiRecord(record: GeminiActivityRecord): boolean {
  const h = record.header?.toLowerCase() || "";
  return h.includes("gemini") || h.includes("bard");
}

/**
 * Normalize a titleUrl to a stable grouping key:
 * - Strip query params and hash fragments so URL variants
 *   (e.g. "?hl=en", "#section") don't create false splits.
 */
function normalizeUrl(titleUrl: string): string {
  return titleUrl.split("?")[0].split("#")[0];
}

/**
 * Generate a stable, deterministic ID for an orphan record (no titleUrl).
 * Uses the ISO time string + first 60 chars of title to create a key
 * that survives re-imports without producing duplicates.
 */
function generateOrphanId(record: GeminiActivityRecord): string {
  const timePart = record.time || "unknown";
  const titlePart = (record.title || "").slice(0, 60).replace(/\s+/g, "_");
  return `gemini-orphan-${timePart}-${titlePart}`;
}

/**
 * Group activity records by titleUrl (same URL = same conversation).
 * Records WITHOUT a titleUrl are each treated as their own standalone
 * chat — Google Takeout often omits titleUrl entirely, and each record
 * represents a separate prompt+response exchange.
 */
function groupByConversation(
  records: GeminiActivityRecord[]
): Map<string, GeminiActivityRecord[]> {
  const groups = new Map<string, GeminiActivityRecord[]>();

  for (const record of records) {
    if (record.titleUrl) {
      // Records with a URL: group by normalized URL (same session)
      const key = normalizeUrl(record.titleUrl);
      const existing = groups.get(key);
      if (existing) {
        existing.push(record);
      } else {
        groups.set(key, [record]);
      }
    } else {
      // Records without a URL: each is its own standalone chat
      const key = generateOrphanId(record);
      groups.set(key, [record]);
    }
  }

  return groups;
}

/**
 * Extract a conversation ID from a Gemini URL.
 * e.g. "https://gemini.google.com/app/abc123def456" -> "abc123def456"
 */
function extractConversationId(url: string): string {
  const parts = url.split("/");
  return parts[parts.length - 1] || url;
}

/**
 * Clean up Gemini activity titles. Google Takeout prefixes user prompts
 * with "Prompted " and actions with "Created ", "Gave feedback: ", etc.
 * Strip the "Prompted " prefix for cleaner display.
 */
function cleanTitle(raw: string): string {
  if (raw.startsWith("Prompted ")) {
    return raw.slice("Prompted ".length);
  }
  return raw;
}

/**
 * Parse Gemini Google Takeout MyActivity.json into normalized ChatImport objects.
 */
export function parseGeminiExport(
  activityRecords: GeminiActivityRecord[]
): ChatImport[] {
  // Filter to Gemini records only
  const geminiRecords = activityRecords.filter(isGeminiRecord);

  if (geminiRecords.length === 0) {
    throw new Error(
      "No Gemini/Bard activity records found. Make sure you selected the correct file (My Activity/Gemini Apps/MyActivity.json)."
    );
  }

  // Group by conversation
  const conversations = groupByConversation(geminiRecords);
  const chats: ChatImport[] = [];

  for (const [url, records] of conversations) {
    // Sort records chronologically
    const sorted = [...records].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
    );

    const messages: ChatMessage[] = [];

    for (const record of sorted) {
      // User prompt is in title (strip "Prompted " prefix added by Takeout)
      if (record.title) {
        messages.push({
          role: "user",
          content: cleanTitle(record.title),
          timestamp: new Date(record.time),
        });
      }

      // AI response is in safeHtmlItem
      if (record.safeHtmlItem && record.safeHtmlItem.length > 0) {
        const responseText = record.safeHtmlItem
          .map((item) => stripHtml(item.html))
          .join("\n\n")
          .trim();

        if (responseText) {
          messages.push({
            role: "assistant",
            content: responseText,
            timestamp: new Date(record.time),
          });
        }
      }
    }

    // Skip empty conversations
    if (messages.length === 0) continue;

    // Use the first user message as the title (cleaned)
    const rawTitle = sorted[0]?.title || "Untitled Gemini Conversation";
    const title = cleanTitle(rawTitle).slice(0, 100);

    const firstTime = new Date(sorted[0]?.time ?? new Date().toISOString());
    const lastTime = new Date(sorted[sorted.length - 1]?.time ?? new Date().toISOString());

    chats.push({
      source: "gemini",
      sourceId: url.startsWith("http") ? extractConversationId(url) : url,
      title,
      messages,
      createdAt: firstTime,
      updatedAt: lastTime,
      messageCount: messages.length,
    });
  }

  return chats;
}
