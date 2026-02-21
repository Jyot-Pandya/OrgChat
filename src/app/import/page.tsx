"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { Upload, FileUp, CheckCircle2, AlertCircle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

import { parseExportFile, type ParseResult } from "@/lib/parsers";

type ImportState = "idle" | "parsing" | "parsed" | "importing" | "done" | "error";

export default function ImportPage() {
  const [state, setState] = useState<ImportState>("idle");
  const [dragActive, setDragActive] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [clearing, setClearing] = useState(false);

  const handleClearChats = useCallback(async (source?: "chatgpt" | "gemini") => {
    const label = source ? `${source} chats` : "all chats";
    if (!confirm(`Are you sure you want to delete ${label}? This cannot be undone.`)) {
      return;
    }

    setClearing(true);
    try {
      const url = source ? `/api/chats?source=${source}` : "/api/chats";
      const response = await fetch(url, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete chats");
      const result = await response.json();
      toast.success(`Deleted ${result.data?.deleted ?? 0} ${label}`);
    } catch {
      toast.error(`Failed to delete ${label}`);
    } finally {
      setClearing(false);
    }
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setState("parsing");
    setErrorMessage("");

    try {
      const result = await parseExportFile(file);
      setParseResult(result);
      setState("parsed");
      toast.success(
        `Found ${result.totalConversations} conversations with ${result.totalMessages} messages`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to parse file";
      setErrorMessage(msg);
      setState("error");
      toast.error(msg);
    }
  }, []);

  const handleImport = useCallback(async () => {
    if (!parseResult) return;

    setState("importing");
    setImportProgress(0);

    try {
      // Send chats in batches of 50
      const batchSize = 50;
      const totalBatches = Math.ceil(parseResult.chats.length / batchSize);

      for (let i = 0; i < totalBatches; i++) {
        const batch = parseResult.chats.slice(
          i * batchSize,
          (i + 1) * batchSize
        );

        const response = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chats: batch }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(
            body?.error ?? `Batch ${i + 1}/${totalBatches} failed (HTTP ${response.status})`
          );
        }

        setImportProgress(Math.round(((i + 1) / totalBatches) * 100));
      }

      setState("done");
      toast.success(
        `Successfully imported ${parseResult.totalConversations} conversations!`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Import failed";
      setErrorMessage(msg);
      setState("error");
      toast.error(msg);
    }
  }, [parseResult]);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);

      const file = e.dataTransfer.files[0];
      if (file) {
        handleFile(file);
      }
    },
    [handleFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFile(file);
      }
    },
    [handleFile]
  );

  const reset = () => {
    setState("idle");
    setParseResult(null);
    setImportProgress(0);
    setErrorMessage("");
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Import Chats</h1>
        <p className="mt-2 text-muted-foreground">
          Upload your ChatGPT or Gemini data export to import your conversations.
        </p>
      </div>

      <div className="mx-auto max-w-2xl">
        {/* Upload Zone */}
        {(state === "idle" || state === "error") && (
          <Card>
            <CardContent className="p-0">
              <label
                htmlFor="file-upload"
                className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors ${
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50 hover:bg-accent/50"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <Upload className="mb-4 h-12 w-12 text-muted-foreground" />
                <h3 className="mb-2 text-lg font-semibold">
                  Drop your export file here
                </h3>
                <p className="mb-4 text-center text-sm text-muted-foreground">
                  Supports ChatGPT (<code>conversations.json</code> or ZIP) and
                  Gemini Google Takeout (<code>MyActivity.json</code> or ZIP)
                </p>
                <Button variant="outline" type="button">
                  <FileUp className="mr-2 h-4 w-4" />
                  Choose File
                </Button>
                <input
                  id="file-upload"
                  type="file"
                  accept=".json,.zip"
                  className="hidden"
                  onChange={handleFileInput}
                />
              </label>
            </CardContent>
          </Card>
        )}

        {/* Parsing state */}
        {state === "parsing" && (
          <Card>
            <CardContent className="flex min-h-[200px] flex-col items-center justify-center">
              <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
              <p className="text-lg font-medium">Parsing your export file...</p>
              <p className="text-sm text-muted-foreground">
                This may take a moment for large exports
              </p>
            </CardContent>
          </Card>
        )}

        {/* Parsed - show preview */}
        {state === "parsed" && parseResult && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                File Parsed Successfully
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg bg-accent p-4">
                  <p className="text-sm text-muted-foreground">Source</p>
                  <p className="text-lg font-bold capitalize">
                    {parseResult.source}
                  </p>
                </div>
                <div className="rounded-lg bg-accent p-4">
                  <p className="text-sm text-muted-foreground">Conversations</p>
                  <p className="text-lg font-bold">
                    {parseResult.totalConversations}
                  </p>
                </div>
                <div className="rounded-lg bg-accent p-4">
                  <p className="text-sm text-muted-foreground">
                    Total Messages
                  </p>
                  <p className="text-lg font-bold">
                    {parseResult.totalMessages}
                  </p>
                </div>
                <div className="rounded-lg bg-accent p-4">
                  <p className="text-sm text-muted-foreground">
                    Avg Messages/Chat
                  </p>
                  <p className="text-lg font-bold">
                    {parseResult.totalConversations > 0
                      ? Math.round(
                          parseResult.totalMessages /
                            parseResult.totalConversations
                        )
                      : 0}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button onClick={handleImport} className="flex-1">
                  Import {parseResult.totalConversations} Conversations
                </Button>
                <Button variant="outline" onClick={reset}>
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Importing */}
        {state === "importing" && (
          <Card>
            <CardContent className="flex min-h-[200px] flex-col items-center justify-center space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-lg font-medium">Importing conversations...</p>
              <div className="w-full max-w-xs">
                <Progress value={importProgress} />
                <p className="mt-2 text-center text-sm text-muted-foreground">
                  {importProgress}%
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Done */}
        {state === "done" && parseResult && (
          <Card>
            <CardContent className="flex min-h-[200px] flex-col items-center justify-center space-y-4">
              <CheckCircle2 className="h-12 w-12 text-green-500" />
              <h3 className="text-xl font-bold">Import Complete!</h3>
              <p className="text-muted-foreground">
                {parseResult.totalConversations} conversations imported
                successfully.
              </p>
              <div className="flex gap-3">
                <Button asChild>
                  <Link href="/chats">Browse Chats</Link>
                </Button>
                <Button variant="outline" onClick={reset}>
                  Import More
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error */}
        {state === "error" && errorMessage && (
          <Card className="mt-4 border-destructive">
            <CardContent className="flex items-start gap-3 py-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div>
                <p className="font-medium text-destructive">Import Error</p>
                <p className="text-sm text-muted-foreground">{errorMessage}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Clear Imported Chats */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trash2 className="h-4 w-4" />
              Clear Imported Chats
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Delete previously imported chats before re-importing. Useful when
              fixing date or formatting issues.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="destructive"
                size="sm"
                onClick={() => handleClearChats()}
                disabled={clearing}
              >
                {clearing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-2 h-4 w-4" />
                )}
                Clear All Chats
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleClearChats("gemini")}
                disabled={clearing}
              >
                Clear Gemini Only
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleClearChats("chatgpt")}
                disabled={clearing}
              >
                Clear ChatGPT Only
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Instructions */}
        <div className="mt-8 space-y-4">
          <h2 className="text-xl font-semibold">How to Export Your Chats</h2>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">ChatGPT</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <ol className="list-inside list-decimal space-y-1">
                <li>Go to ChatGPT Settings &rarr; Data Controls</li>
                <li>Click &ldquo;Export Data&rdquo;</li>
                <li>Wait for the email with your download link</li>
                <li>
                  Upload the ZIP file or extract and upload{" "}
                  <code>conversations.json</code>
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Google Gemini</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <ol className="list-inside list-decimal space-y-1">
                <li>
                  Go to{" "}
                  <a
                    href="https://takeout.google.com"
                    className="underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Google Takeout
                  </a>
                </li>
                <li>Deselect all, then select &ldquo;My Activity&rdquo;</li>
                <li>Filter to &ldquo;Gemini Apps&rdquo; only</li>
                <li>Export and download the archive</li>
                <li>
                  Upload the ZIP or extract and upload{" "}
                  <code>MyActivity.json</code>
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
