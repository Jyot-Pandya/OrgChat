import { NextRequest, NextResponse } from "next/server";
import type { UpdateQuery } from "mongoose";

import { connectToDatabase } from "@/lib/db/mongodb";
import { ChatModel, type ChatDocument } from "@/lib/db/models/chat";
import { getErrorMessage } from "@/lib/utils";

// GET /api/chats - List chats with filtering, search, pagination
export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const source = searchParams.get("source") || "";
    const isStarred = searchParams.get("isStarred");
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortOrder = searchParams.get("sortOrder") || "desc";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

    // Build filter query
    const filter: Record<string, unknown> = {};

    if (search) {
      filter.$text = { $search: search };
    }
    if (category) {
      filter.category = category;
    }
    if (source) {
      filter.source = source;
    }
    if (isStarred === "true") {
      filter.isStarred = true;
    }

    const total = await ChatModel.countDocuments(filter);
    const chats = await ChatModel.find(filter)
      .select("-messages") // Exclude messages for list view performance
      .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean();

    return NextResponse.json({
      data: chats,
      total,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("GET /api/chats failed:", error);
    return NextResponse.json(
      { error: `Failed to fetch chats: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}

// POST /api/chats - Bulk import chats
export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();

    const body = await request.json();
    const { chats } = body;

    if (!Array.isArray(chats) || chats.length === 0) {
      return NextResponse.json(
        { error: "Expected a non-empty array of chats" },
        { status: 400 }
      );
    }

    // Use bulkWrite with upsert to avoid duplicates based on sourceId + source.
    // Important: Mongoose 9 bulkWrite applies schema-level timestamps by default,
    // overwriting any $set.createdAt with new Date(). We pass { timestamps: false }
    // to bulkWrite() and handle dates manually:
    //   - _id must never appear in $set (MongoDB "immutable field" error on update)
    //   - createdAt / updatedAt are explicitly converted from ISO strings to Date
    //     objects since bulkWrite also bypasses Mongoose's schema casting.
    const operations = chats.map(
      (chat: { sourceId: string; source: string; createdAt?: unknown; updatedAt?: unknown; _id?: unknown; messages?: Array<{ timestamp?: unknown; [key: string]: unknown }>; [key: string]: unknown }) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { _id, createdAt, updatedAt, messages, ...rest } = chat;

        // Convert message timestamps from ISO strings to Date objects
        const castMessages = (messages || []).map((msg) => ({
          ...msg,
          timestamp: msg.timestamp ? new Date(msg.timestamp as string) : undefined,
        }));

        return {
          updateOne: {
            filter: { sourceId: chat.sourceId, source: chat.source as "chatgpt" | "gemini" },
            update: {
              $set: {
                ...rest,
                messages: castMessages,
                createdAt: createdAt ? new Date(createdAt as string) : new Date(),
                updatedAt: updatedAt ? new Date(updatedAt as string) : new Date(),
              },
            } as UpdateQuery<ChatDocument>,
            upsert: true,
          },
        };
      }
    );

    // Disable Mongoose's automatic timestamp injection so our explicit
    // createdAt / updatedAt values from the source export are preserved.
    // Without this, Mongoose 9 overwrites $set.createdAt with new Date().
    const result = await ChatModel.bulkWrite(operations, { timestamps: false });

    return NextResponse.json({
      data: {
        imported: result.upsertedCount,
        updated: result.modifiedCount,
        total: chats.length,
      },
    });
  } catch (error) {
    console.error("POST /api/chats failed:", error);
    return NextResponse.json(
      { error: `Failed to import chats: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}

// DELETE /api/chats - Delete all chats (with optional source filter)
export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const source = searchParams.get("source");

    const filter = source ? { source } : {};
    const result = await ChatModel.deleteMany(filter);

    return NextResponse.json({
      data: { deleted: result.deletedCount },
    });
  } catch (error) {
    console.error("DELETE /api/chats failed:", error);
    return NextResponse.json(
      { error: `Failed to delete chats: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}
