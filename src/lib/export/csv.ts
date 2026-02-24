import Papa from "papaparse";

import type { Chat } from "@/types";

interface ChatRow {
  title: string;
  source: string;
  category: string;
  isStarred: boolean;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
  summary: string;
  tags: string;
}

export function exportToCSV(chats: Chat[]): string {
  const rows: ChatRow[] = chats.map((chat) => ({
    title: chat.title,
    source: chat.source,
    category: chat.category || "Uncategorized",
    isStarred: chat.isStarred,
    messageCount: chat.messageCount,
    createdAt: new Date(chat.createdAt).toISOString(),
    updatedAt: new Date(chat.updatedAt).toISOString(),
    summary: chat.summary || "",
    tags: chat.tags.join(", "),
  }));

  return Papa.unparse(rows);
}

export function downloadCSV(chats: Chat[], filename = "orgchat-export.csv") {
  const csv = exportToCSV(chats);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
