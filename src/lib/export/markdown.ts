import type { Chat } from "@/types";

export function exportToMarkdown(chats: Chat[]): string {
  const sections = chats.map((chat) => {
    const header = `## ${chat.title}`;
    const meta = [
      `- **Source:** ${chat.source}`,
      `- **Category:** ${chat.category || "Uncategorized"}`,
      `- **Messages:** ${chat.messageCount}`,
      `- **Created:** ${new Date(chat.createdAt).toLocaleDateString()}`,
      chat.isStarred ? "- **Starred**" : "",
      chat.summary ? `- **Summary:** ${chat.summary}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const messages = chat.messages
      .map((m) => {
        const roleLabel = m.role === "user" ? "**User**" : "**Assistant**";
        return `### ${roleLabel}\n\n${m.content}`;
      })
      .join("\n\n---\n\n");

    return `${header}\n\n${meta}\n\n${messages}`;
  });

  return `# OrgChat Export\n\n_Exported on ${new Date().toLocaleDateString()}_\n\n---\n\n${sections.join("\n\n---\n\n")}`;
}

export function downloadMarkdown(
  chats: Chat[],
  filename = "orgchat-export.md"
) {
  const md = exportToMarkdown(chats);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
