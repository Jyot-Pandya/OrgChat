import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db/mongodb";
import { ChatModel } from "@/lib/db/models/chat";
import { categorizeChat, buildMessagePreview } from "@/lib/ai/categorizer";
import type { AIProviderConfig } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";
import { getErrorMessage } from "@/lib/utils";

// POST /api/categorize - Categorize chats using AI
export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const {
      chatIds,
      config,
      categories = [...DEFAULT_CATEGORIES],
    }: {
      chatIds?: string[];
      config: AIProviderConfig;
      categories?: string[];
    } = body;

    if (!config || !config.provider) {
      return NextResponse.json(
        { error: "AI provider configuration is required" },
        { status: 400 }
      );
    }

    // If no chatIds specified, get all uncategorized chats
    const filter = chatIds
      ? { _id: { $in: chatIds } }
      : { $or: [{ category: { $exists: false } }, { category: null }, { category: "" }] };

    const chats = await ChatModel.find(filter)
      .select("title messages")
      .lean();

    if (chats.length === 0) {
      return NextResponse.json({
        data: { categorized: 0, message: "No chats to categorize" },
      });
    }

    const results = [];
    let categorized = 0;

    // Process one at a time to avoid rate limits
    for (const chat of chats) {
      try {
        const preview = buildMessagePreview(chat.messages);
        const result = await categorizeChat(
          chat._id.toString(),
          chat.title,
          chat.messages,
          categories,
          config
        );

        // Update the chat in the database
        await ChatModel.findByIdAndUpdate(chat._id, {
          $set: {
            category: result.category,
            summary: result.summary || preview.slice(0, 200),
          },
        });

        results.push(result);
        categorized++;
      } catch (error) {
        console.error(
          `Failed to categorize chat ${chat._id}:`,
          error
        );
        results.push({
          chatId: chat._id.toString(),
          category: "Other",
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    return NextResponse.json({
      data: {
        categorized,
        total: chats.length,
        results,
      },
    });
  } catch (error) {
    console.error("POST /api/categorize failed:", error);
    return NextResponse.json(
      { error: `Failed to categorize chats: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}
