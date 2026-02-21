"use client";

import { useCallback, useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Star,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Download,
  Sparkles,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useChats } from "@/hooks/use-chats";
import type { ChatFilters } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";
import { downloadJSON, downloadCSV, downloadMarkdown } from "@/lib/export";
import type { Chat } from "@/types";

function ChatsContent() {
  const searchParams = useSearchParams();
  const { chats, total, loading, fetchChats, toggleStar, deleteChat } =
    useChats();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [category, setCategory] = useState(
    searchParams.get("category") || ""
  );
  const [source, setSource] = useState(searchParams.get("source") || "");
  const [isStarred, setIsStarred] = useState(
    searchParams.get("isStarred") === "true"
  );
  const [page, setPage] = useState(1);
  const [categorizing, setCategorizing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const pageSize = 20;

  const loadChats = useCallback(() => {
    const filters: ChatFilters = {
      page,
      pageSize,
      sortBy: "createdAt",
      sortOrder: "desc",
    };
    if (search) filters.search = search;
    if (category) filters.category = category;
    if (source) filters.source = source as "chatgpt" | "gemini";
    if (isStarred) filters.isStarred = true;

    fetchChats(filters);
  }, [fetchChats, page, search, category, source, isStarred]);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadChats();
  };

  const handleCategorize = async () => {
    setCategorizing(true);
    try {
      // Load settings to get AI config
      const settingsRes = await fetch("/api/settings");
      const settingsData = await settingsRes.json();
      const config = settingsData.data?.aiProvider;

      if (!config) {
        toast.error("Please configure an AI provider in Settings first");
        return;
      }

      const response = await fetch("/api/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          categories: settingsData.data?.categories || [...DEFAULT_CATEGORIES],
        }),
      });

      const result = await response.json();
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(
          `Categorized ${result.data.categorized} of ${result.data.total} chats`
        );
        loadChats();
      }
    } catch {
      toast.error("Failed to categorize chats");
    } finally {
      setCategorizing(false);
    }
  };

  const handleExport = async (format: string) => {
    if (format === "csv") {
      // CSV is metadata-only — no messages needed, use fast path
      downloadCSV(chats as Chat[]);
      toast.success("Exported to CSV");
      return;
    }

    // JSON and Markdown need full message data. Fetch each chat individually.
    setIsExporting(true);
    try {
      const fullChats = await Promise.all(
        chats.map(async (chat) => {
          const res = await fetch(`/api/chats/${chat._id}`);
          if (!res.ok) throw new Error(`Failed to fetch chat ${chat._id}`);
          const result = await res.json();
          return result.data as Chat;
        })
      );

      switch (format) {
        case "json":
          downloadJSON(fullChats);
          toast.success("Exported to JSON");
          break;
        case "markdown":
          downloadMarkdown(fullChats);
          toast.success("Exported to Markdown");
          break;
      }
    } catch {
      toast.error("Export failed — could not fetch full chat data");
    } finally {
      setIsExporting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            {isStarred ? "Starred Chats" : "All Chats"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {total} conversation{total !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCategorize}
            disabled={categorizing}
          >
            {categorizing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {categorizing ? "Categorizing..." : "Auto-Categorize"}
          </Button>
          <Select onValueChange={handleExport} disabled={isExporting}>
            <SelectTrigger className="w-[140px]">
              {isExporting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              <SelectValue placeholder={isExporting ? "Exporting..." : "Export"} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="json">Export JSON</SelectItem>
              <SelectItem value="csv">Export CSV</SelectItem>
              <SelectItem value="markdown">Export Markdown</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-3">
        <form onSubmit={handleSearch} className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search chats..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </form>

        <Select
          value={category}
          onValueChange={(v) => {
            setCategory(v === "all" ? "" : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[160px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {[...DEFAULT_CATEGORIES].map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={source}
          onValueChange={(v) => {
            setSource(v === "all" ? "" : v);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            <SelectItem value="chatgpt">ChatGPT</SelectItem>
            <SelectItem value="gemini">Gemini</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant={isStarred ? "default" : "outline"}
          size="icon"
          onClick={() => {
            setIsStarred(!isStarred);
            setPage(1);
          }}
        >
          <Star className="h-4 w-4" />
        </Button>
      </div>

      {/* Chat List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : chats.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20">
            <p className="text-lg font-medium text-muted-foreground">
              No chats found
            </p>
            <p className="text-sm text-muted-foreground">
              {total === 0
                ? "Import some chats to get started"
                : "Try adjusting your filters"}
            </p>
            {total === 0 && (
              <Button asChild className="mt-4">
                <Link href="/import">Import Chats</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {chats.map((chat) => (
            <Card
              key={chat._id}
              className="transition-colors hover:bg-accent/50"
            >
              <CardContent className="flex items-center gap-4 py-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  onClick={(e) => {
                    e.preventDefault();
                    toggleStar(chat._id, chat.isStarred);
                  }}
                >
                  <Star
                    className={`h-4 w-4 ${
                      chat.isStarred
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground"
                    }`}
                  />
                </Button>

                <Link
                  href={`/chats/${chat._id}`}
                  className="flex min-w-0 flex-1 items-center gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{chat.title}</p>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="capitalize">{chat.source}</span>
                      <span>&middot;</span>
                      <span>{chat.messageCount} messages</span>
                      <span>&middot;</span>
                      <span>
                        {new Date(chat.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {chat.category && (
                    <Badge variant="secondary" className="shrink-0">
                      {chat.category}
                    </Badge>
                  )}
                </Link>

                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.preventDefault();
                    if (confirm("Delete this chat?")) {
                      deleteChat(chat._id);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="mr-1 h-4 w-4" />
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export default function ChatsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <ChatsContent />
    </Suspense>
  );
}
