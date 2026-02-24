import { jsPDF } from "jspdf";

import type { Chat } from "@/types";

export function exportToPDF(chats: Chat[], filename = "orgchat-export.pdf") {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 20;

  // Title
  doc.setFontSize(20);
  doc.text("OrgChat Export", margin, y);
  y += 10;

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Exported on ${new Date().toLocaleDateString()}`, margin, y);
  y += 10;

  doc.setTextColor(0);

  for (const chat of chats) {
    // Check if we need a new page
    if (y > 260) {
      doc.addPage();
      y = 20;
    }

    // Chat title
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    const titleLines = doc.splitTextToSize(chat.title, maxWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 6 + 2;

    // Metadata
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    const meta = `Source: ${chat.source} | Category: ${chat.category || "Uncategorized"} | Messages: ${chat.messageCount} | ${new Date(chat.createdAt).toLocaleDateString()}`;
    doc.text(meta, margin, y);
    y += 6;

    if (chat.summary) {
      const summaryLines = doc.splitTextToSize(
        `Summary: ${chat.summary}`,
        maxWidth
      );
      doc.text(summaryLines, margin, y);
      y += summaryLines.length * 4 + 2;
    }

    doc.setTextColor(0);

    // Messages (first 10 to keep PDF manageable)
    const messagesToShow = chat.messages.slice(0, 10);
    for (const msg of messagesToShow) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(msg.role === "user" ? "User:" : "Assistant:", margin, y);
      y += 5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      // Truncate long messages
      const content =
        msg.content.length > 500
          ? msg.content.slice(0, 500) + "..."
          : msg.content;
      const lines = doc.splitTextToSize(content, maxWidth);
      const linesToShow = lines.slice(0, 15);
      doc.text(linesToShow, margin, y);
      y += linesToShow.length * 4 + 4;
    }

    if (chat.messages.length > 10) {
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(
        `... and ${chat.messages.length - 10} more messages`,
        margin,
        y
      );
      doc.setTextColor(0);
      y += 6;
    }

    // Separator
    y += 4;
    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
  }

  doc.save(filename);
}
