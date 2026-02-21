"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, Plus, X, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

import type { AIProviderConfig, AIProviderType } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";

interface OllamaModel {
  name: string;
  size: number;
  modifiedAt: string;
}

export default function SettingsPage() {
  const [provider, setProvider] = useState<AIProviderType>("ollama");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("llama3.2");
  const [endpoint, setEndpoint] = useState("http://localhost:11434");
  const [categories, setCategories] = useState<string[]>([
    ...DEFAULT_CATEGORIES,
  ]);
  const [newCategory, setNewCategory] = useState("");
  const [ollamaModels, setOllamaModels] = useState<OllamaModel[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load settings on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/settings");
        if (response.ok) {
          const result = await response.json();
          const settings = result.data;
          if (settings.aiProvider) {
            setProvider(settings.aiProvider.provider);
            setApiKey(settings.aiProvider.apiKey || "");
            setModel(settings.aiProvider.model || "");
            setEndpoint(
              settings.aiProvider.endpoint || "http://localhost:11434"
            );
          }
          if (settings.categories) {
            setCategories(settings.categories);
          }
        }
      } catch {
        // Use defaults
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  const loadOllamaModels = useCallback(async () => {
    setLoadingModels(true);
    try {
      const response = await fetch(
        `/api/ollama/models?endpoint=${encodeURIComponent(endpoint)}`
      );
      if (response.ok) {
        const result = await response.json();
        setOllamaModels(result.data || []);
      } else {
        setOllamaModels([]);
      }
    } catch {
      setOllamaModels([]);
    } finally {
      setLoadingModels(false);
    }
  }, [endpoint]);

  // Load Ollama models when provider changes to ollama
  useEffect(() => {
    if (provider === "ollama") {
      loadOllamaModels();
    }
  }, [provider, endpoint, loadOllamaModels]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const config: AIProviderConfig = {
        provider,
        model,
        ...(apiKey && { apiKey }),
        ...(provider === "ollama" && { endpoint }),
      };

      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiProvider: config, categories }),
      });

      if (response.ok) {
        toast.success("Settings saved");
      } else {
        toast.error("Failed to save settings");
      }
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const addCategory = () => {
    const trimmed = newCategory.trim();
    if (trimmed && !categories.includes(trimmed)) {
      setCategories([...categories, trimmed]);
      setNewCategory("");
    }
  };

  const removeCategory = (cat: string) => {
    setCategories(categories.filter((c) => c !== cat));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-2 text-muted-foreground">
          Configure your AI provider and categorization preferences.
        </p>
      </div>

      <div className="mx-auto max-w-2xl space-y-6">
        {/* AI Provider */}
        <Card>
          <CardHeader>
            <CardTitle>AI Provider</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select
                value={provider}
                onValueChange={(v) => {
                  setProvider(v as AIProviderType);
                  // Set default models
                  if (v === "openai") setModel("gpt-4o-mini");
                  else if (v === "gemini") setModel("gemini-1.5-flash");
                  else setModel("llama3.2");
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ollama">
                    Ollama (Local)
                  </SelectItem>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="gemini">Google Gemini</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* API Key (for OpenAI and Gemini) */}
            {(provider === "openai" || provider === "gemini") && (
              <div className="space-y-2">
                <Label>API Key</Label>
                <Input
                  type="password"
                  placeholder={
                    provider === "openai"
                      ? "sk-..."
                      : "AIza..."
                  }
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Your API key is stored locally and never shared.
                </p>
              </div>
            )}

            {/* Ollama Endpoint */}
            {provider === "ollama" && (
              <div className="space-y-2">
                <Label>Ollama Endpoint</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="http://localhost:11434"
                    value={endpoint}
                    onChange={(e) => setEndpoint(e.target.value)}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={loadOllamaModels}
                    disabled={loadingModels}
                  >
                    {loadingModels ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Model Selection */}
            <div className="space-y-2">
              <Label>Model</Label>
              {provider === "ollama" && ollamaModels.length > 0 ? (
                <Select value={model} onValueChange={setModel}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a model" />
                  </SelectTrigger>
                  <SelectContent>
                    {ollamaModels.map((m) => (
                      <SelectItem key={m.name} value={m.name}>
                        {m.name} ({formatBytes(m.size)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder={
                    provider === "openai"
                      ? "gpt-4o-mini"
                      : provider === "gemini"
                        ? "gemini-1.5-flash"
                        : "llama3.2"
                  }
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              )}
              {provider === "ollama" && ollamaModels.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {loadingModels
                    ? "Loading models..."
                    : "Could not connect to Ollama. Make sure it is running."}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Categories */}
        <Card>
          <CardHeader>
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              These categories will be used for AI auto-categorization.
            </p>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Badge
                  key={cat}
                  variant="secondary"
                  className="cursor-pointer gap-1 pr-1"
                >
                  {cat}
                  <button
                    onClick={() => removeCategory(cat)}
                    className="rounded-full p-0.5 hover:bg-destructive/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="Add a category..."
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCategory()}
              />
              <Button variant="outline" onClick={addCategory}>
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </div>
          </CardContent>
        </Card>

        <Separator />

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Settings
          </Button>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
