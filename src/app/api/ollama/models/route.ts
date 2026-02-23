import { NextRequest, NextResponse } from "next/server";

import { listOllamaModels } from "@/lib/ai/providers/ollama";

// GET /api/ollama/models - List available Ollama models
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const endpoint = searchParams.get("endpoint") || undefined;

    const models = await listOllamaModels(endpoint);

    return NextResponse.json({
      data: models.map((m) => ({
        name: m.name,
        size: m.size,
        modifiedAt: m.modified_at,
      })),
    });
  } catch (error) {
    console.error("GET /api/ollama/models failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to connect to Ollama",
      },
      { status: 500 }
    );
  }
}
