import JSZip from "jszip";

import type { ChatImport } from "@/types";

import { parseChatGPTExport } from "./chatgpt";
import { parseGeminiExport } from "./gemini";

export type ParseResult = {
  chats: ChatImport[];
  source: "chatgpt" | "gemini";
  totalConversations: number;
  totalMessages: number;
};

/**
 * Detect file type and parse accordingly.
 * Supports:
 *  - ChatGPT: conversations.json directly, or a ZIP containing it
 *  - Gemini: MyActivity.json directly, or a Google Takeout ZIP/TGZ
 */
export async function parseExportFile(file: File): Promise<ParseResult> {
  const fileName = file.name.toLowerCase();

  if (fileName.endsWith(".zip")) {
    return parseZipFile(file);
  }

  if (fileName.endsWith(".json")) {
    return parseJsonFile(file);
  }

  throw new Error(
    `Unsupported file type: ${file.name}. Please upload a .json or .zip file.`
  );
}

async function parseZipFile(file: File): Promise<ParseResult> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  // Look for ChatGPT conversations.json
  const conversationsFile = zip.file("conversations.json");
  if (conversationsFile) {
    const jsonStr = await conversationsFile.async("string");
    const data = JSON.parse(jsonStr);
    const chats = parseChatGPTExport(data);
    return {
      chats,
      source: "chatgpt",
      totalConversations: chats.length,
      totalMessages: chats.reduce((sum, c) => sum + c.messageCount, 0),
    };
  }

  // Look for Gemini Takeout MyActivity.json
  // It can be at various paths within the Takeout archive
  const geminiPaths = [
    /My Activity\/Gemini Apps\/MyActivity\.json$/i,
    /My Activity\/Bard\/MyActivity\.json$/i,
    /MyActivity\.json$/i,
  ];

  for (const pattern of geminiPaths) {
    const matchingFile = zip.file(pattern);
    if (matchingFile && matchingFile.length > 0) {
      const jsonStr = await matchingFile[0].async("string");
      const data = JSON.parse(jsonStr);
      const chats = parseGeminiExport(data);
      return {
        chats,
        source: "gemini",
        totalConversations: chats.length,
        totalMessages: chats.reduce((sum, c) => sum + c.messageCount, 0),
      };
    }
  }

  throw new Error(
    "Could not find conversations.json (ChatGPT) or MyActivity.json (Gemini) in the ZIP file."
  );
}

async function parseJsonFile(file: File): Promise<ParseResult> {
  const text = await file.text();
  const data = JSON.parse(text);

  if (!Array.isArray(data)) {
    throw new Error("Expected a JSON array in the file.");
  }

  if (data.length === 0) {
    throw new Error("The JSON file is empty (no records found).");
  }

  // Detect format: ChatGPT has "mapping" and "conversation_id" fields,
  // Gemini has "header" and "safeHtmlItem" fields
  const first = data[0];

  if (first.mapping && first.conversation_id) {
    const chats = parseChatGPTExport(data);
    return {
      chats,
      source: "chatgpt",
      totalConversations: chats.length,
      totalMessages: chats.reduce((sum, c) => sum + c.messageCount, 0),
    };
  }

  if (first.header || first.safeHtmlItem || first.titleUrl) {
    const chats = parseGeminiExport(data);
    return {
      chats,
      source: "gemini",
      totalConversations: chats.length,
      totalMessages: chats.reduce((sum, c) => sum + c.messageCount, 0),
    };
  }

  throw new Error(
    "Could not detect file format. Make sure this is a ChatGPT or Gemini export file."
  );
}
