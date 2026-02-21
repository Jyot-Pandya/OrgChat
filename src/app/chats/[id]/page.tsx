"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Star,
  Trash2,
  Loader2,
  User,
  Bot,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { Chat } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ChatDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const router = useRouter();
  const [chat, setChat] = useState<Chat | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadChat() {
      try {
        const response = await fetch(`/api/chats/${id}`);
        if (!response.ok) throw new Error("Chat not found");
        const result = await response.json();
        setChat(result.data);
      } catch {
        toast.error("Failed to load chat");
      } finally {
        setLoading(false);
      }
    }

    loadChat();
  }, [id]);

  const handleToggleStar = async () => {
    if (!chat) return;

    try {
      const response = await fetch(`/api/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isStarred: !chat.isStarred }),
      });
      if (response.ok) {
        setChat({ ...chat, isStarred: !chat.isStarred });
      }
    } catch {
      toast.error("Failed to update");
    }
  };

  const handleCategoryChange = async (category: string) => {
    if (!chat) return;

    try {
      const response = await fetch(`/api/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category }),
      });
      if (response.ok) {
        setChat({ ...chat, category });
        toast.success(`Category set to ${category}`);
      }
    } catch {
      toast.error("Failed to update category");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this chat?")) return;

    try {
      const response = await fetch(`/api/chats/${id}`, { method: "DELETE" });
      if (response.ok) {
        toast.success("Chat deleted");
        router.push("/chats");
      }
    } catch {
      toast.error("Failed to delete chat");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="flex flex-col items-center justify-center p-20">
        <p className="text-lg text-muted-foreground">Chat not found</p>
        <Button asChild className="mt-4">
          <Link href="/chats">Back to Chats</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <div className="flex items-center gap-4 border-b border-border px-6 py-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/chats">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">{chat.title}</h1>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="capitalize">{chat.source}</span>
            {chat.aiModel && (
              <>
                <span>&middot;</span>
                <span>{chat.aiModel}</span>
              </>
            )}
            <span>&middot;</span>
            <span>{chat.messageCount} messages</span>
            <span>&middot;</span>
            <span>{new Date(chat.createdAt).toLocaleDateString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {chat.category && (
            <Badge variant="secondary">{chat.category}</Badge>
          )}

          <Select
            value={chat.category || ""}
            onValueChange={handleCategoryChange}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Set Category" />
            </SelectTrigger>
            <SelectContent>
              {[...DEFAULT_CATEGORIES].map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleToggleStar}
          >
            <Star
              className={`h-4 w-4 ${
                chat.isStarred
                  ? "fill-yellow-400 text-yellow-400"
                  : "text-muted-foreground"
              }`}
            />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive"
            onClick={handleDelete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Summary */}
      {chat.summary && (
        <div className="border-b border-border bg-accent/50 px-6 py-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium">Summary:</span> {chat.summary}
          </p>
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1">
        <div className="mx-auto max-w-3xl space-y-4 px-6 py-6">
          {chat.messages.map((message, idx) => (
            <div key={idx}>
              <div
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-accent"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm">
                    {message.content}
                  </p>
                  {message.timestamp && (
                    <p
                      className={`mt-1 text-xs ${
                        message.role === "user"
                          ? "text-primary-foreground/70"
                          : "text-muted-foreground"
                      }`}
                    >
                      {new Date(message.timestamp).toLocaleString()}
                    </p>
                  )}
                </div>

                {message.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>

              {idx < chat.messages.length - 1 && (
                <Separator className="my-2 opacity-0" />
              )}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
