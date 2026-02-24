import type { Chat } from "@/types";

export function exportToJSON(chats: Chat[]): string {
  const exportData = chats.map((chat) => ({
    title: chat.title,
    source: chat.source,
    category: chat.category || "Uncategorized",
    isStarred: chat.isStarred,
    tags: chat.tags,
    messageCount: chat.messageCount,
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
    summary: chat.summary,
    messages: chat.messages,
  }));

  return JSON.stringify(exportData, null, 2);
}

export function downloadJSON(chats: Chat[], filename = "orgchat-export.json") {
  const json = exportToJSON(chats);
  downloadFile(json, filename, "application/json");
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
