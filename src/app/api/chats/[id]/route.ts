import { NextRequest, NextResponse } from "next/server";

import { connectToDatabase } from "@/lib/db/mongodb";
import { ChatModel } from "@/lib/db/models/chat";
import { getErrorMessage } from "@/lib/utils";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/chats/[id] - Get a single chat with messages
export async function GET(_request: NextRequest, { params }: RouteParams) {
  try {
    await connectToDatabase();
    const { id } = await params;

    const chat = await ChatModel.findById(id).lean();
    if (!chat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    return NextResponse.json({ data: chat });
  } catch (error) {
    console.error("GET /api/chats/[id] failed:", error);
    return NextResponse.json(
      { error: `Failed to fetch chat: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}

// PATCH /api/chats/[id] - Update chat fields (category, isStarred, tags, etc.)
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    await connectToDatabase();
    const { id } = await params;
    const body = await request.json();

    // Only allow updating specific fields
    const allowedFields = ["category", "isStarred", "tags", "title", "summary"];
    const updates: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in body) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 }
      );
    }

    const chat = await ChatModel.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    )
      .select("-messages")
      .lean();

    if (!chat) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    return NextResponse.json({ data: chat });
  } catch (error) {
    console.error("PATCH /api/chats/[id] failed:", error);
    return NextResponse.json(
      { error: `Failed to update chat: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}

// DELETE /api/chats/[id] - Delete a single chat
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    await connectToDatabase();
    const { id } = await params;

    const result = await ChatModel.findByIdAndDelete(id);
    if (!result) {
      return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    }

    return NextResponse.json({ data: { deleted: true } });
  } catch (error) {
    console.error("DELETE /api/chats/[id] failed:", error);
    return NextResponse.json(
      { error: `Failed to delete chat: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}
