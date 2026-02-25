"use client";

import { useCallback, useEffect, useState } from "react";

import type { AIProviderConfig, AppSettings } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";

const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: {
    provider: "ollama",
    model: "llama3.2",
    endpoint: "http://localhost:11434",
  },
  categories: [...DEFAULT_CATEGORIES],
};

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch("/api/settings");
      if (response.ok) {
        const result = await response.json();
        setSettings(result.data);
      }
    } catch {
      // Use defaults if settings can't be loaded
    } finally {
      setLoading(false);
    }
  };

  const updateSettings = useCallback(async (updates: Partial<AppSettings>) => {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      if (response.ok) {
        const result = await response.json();
        setSettings(result.data);
      }
    } finally {
      setSaving(false);
    }
  }, []);

  const updateAIProvider = useCallback(
    async (config: AIProviderConfig) => {
      await updateSettings({ aiProvider: config });
    },
    [updateSettings]
  );

  return {
    settings,
    loading,
    saving,
    updateSettings,
    updateAIProvider,
  };
}
