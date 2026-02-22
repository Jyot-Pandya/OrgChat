import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile, mkdir } from "fs/promises";
import path from "path";

import type { AIProviderConfig } from "@/types";
import { DEFAULT_CATEGORIES } from "@/types";
import { getErrorMessage } from "@/lib/utils";

interface AppSettings {
  aiProvider: AIProviderConfig;
  categories: string[];
}

const SETTINGS_DIR = path.join(process.cwd(), ".orgchat");
const SETTINGS_FILE = path.join(SETTINGS_DIR, "settings.json");

const DEFAULT_SETTINGS: AppSettings = {
  aiProvider: {
    provider: "ollama",
    model: "llama3.2",
    endpoint: "http://localhost:11434",
  },
  categories: [...DEFAULT_CATEGORIES],
};

async function loadSettings(): Promise<AppSettings> {
  try {
    const data = await readFile(SETTINGS_FILE, "utf-8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

async function saveSettings(settings: AppSettings): Promise<void> {
  await mkdir(SETTINGS_DIR, { recursive: true });
  await writeFile(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf-8");
}

// GET /api/settings - Load app settings
export async function GET() {
  try {
    const settings = await loadSettings();
    return NextResponse.json({ data: settings });
  } catch (error) {
    console.error("GET /api/settings failed:", error);
    return NextResponse.json(
      { error: `Failed to load settings: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}

// PUT /api/settings - Save app settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const current = await loadSettings();

    const updated: AppSettings = {
      aiProvider: body.aiProvider || current.aiProvider,
      categories: body.categories || current.categories,
    };

    await saveSettings(updated);

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PUT /api/settings failed:", error);
    return NextResponse.json(
      { error: `Failed to save settings: ${getErrorMessage(error)}` },
      { status: 500 }
    );
  }
}
