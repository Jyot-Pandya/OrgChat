import mongoose, { Schema, type Document } from "mongoose";

import type { ChatMessage } from "@/types";

export interface ChatDocument extends Document {
  source: "chatgpt" | "gemini";
  sourceId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
  aiModel?: string;
  category?: string;
  isStarred: boolean;
  tags: string[];
  messageCount: number;
  summary?: string;
}

const messageSchema = new Schema<ChatMessage>(
  {
    role: { type: String, enum: ["user", "assistant", "system"], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date },
  },
  { _id: false }
);

const chatSchema = new Schema<ChatDocument>(
  {
    source: { type: String, enum: ["chatgpt", "gemini"], required: true },
    sourceId: { type: String, required: true },
    title: { type: String, required: true, default: "Untitled" },
    messages: { type: [messageSchema], default: [] },
    aiModel: { type: String },
    category: { type: String },
    isStarred: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    messageCount: { type: Number, default: 0 },
    summary: { type: String },
  },
  { timestamps: true }
);

// Indexes for common queries
chatSchema.index({ category: 1 });
chatSchema.index({ isStarred: 1 });
chatSchema.index({ source: 1 });
chatSchema.index({ createdAt: -1 });
chatSchema.index({ sourceId: 1, source: 1 }, { unique: true });
chatSchema.index({ title: "text" });

// Prevent model recompilation in dev (hot reload)
export const ChatModel =
  (mongoose.models.Chat as mongoose.Model<ChatDocument>) ||
  mongoose.model<ChatDocument>("Chat", chatSchema);
