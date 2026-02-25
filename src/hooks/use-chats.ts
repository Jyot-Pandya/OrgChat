"use client";

import { useCallback, useState } from "react";

import type { Chat, ChatFilters, PaginatedResponse } from "@/types";

export function useChats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchChats = useCallback(async (filters: ChatFilters = {}) => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.category) params.set("category", filters.category);
      if (filters.source) params.set("source", filters.source);
      if (filters.isStarred) params.set("isStarred", "true");
      if (filters.sortBy) params.set("sortBy", filters.sortBy);
      if (filters.sortOrder) params.set("sortOrder", filters.sortOrder);
      if (filters.page) params.set("page", filters.page.toString());
      if (filters.pageSize) params.set("pageSize", filters.pageSize.toString());

      const response = await fetch(`/api/chats?${params.toString()}`);
      if (!response.ok) throw new Error("Failed to fetch chats");

      const result: PaginatedResponse<Chat> = await response.json();
      setChats(result.data);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  const toggleStar = useCallback(
    async (chatId: string, isStarred: boolean) => {
      try {
        const response = await fetch(`/api/chats/${chatId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isStarred: !isStarred }),
        });
        if (!response.ok) throw new Error("Failed to update");

        setChats((prev) =>
          prev.map((c) =>
            c._id === chatId ? { ...c, isStarred: !isStarred } : c
          )
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      }
    },
    []
  );

  const deleteChat = useCallback(async (chatId: string) => {
    try {
      const response = await fetch(`/api/chats/${chatId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete");

      setChats((prev) => prev.filter((c) => c._id !== chatId));
      setTotal((prev) => prev - 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    }
  }, []);

  return {
    chats,
    total,
    loading,
    error,
    fetchChats,
    toggleStar,
    deleteChat,
  };
}
