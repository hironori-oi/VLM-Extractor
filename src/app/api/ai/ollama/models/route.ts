import { NextRequest, NextResponse } from "next/server";

interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
}

interface OllamaTagsResponse {
  models: OllamaModel[];
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const baseUrl = searchParams.get("base_url") || "http://localhost:11434";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(`${baseUrl}/api/tags`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: "Ollamaサーバーへの接続に失敗しました" },
        { status: 502 }
      );
    }

    const data = (await res.json()) as OllamaTagsResponse;
    const models = (data.models || []).map((m) => ({
      name: m.name,
      modified_at: m.modified_at,
      size: m.size,
    }));

    return NextResponse.json({ data: { models } });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "AbortError"
        ? "Ollamaサーバーへの接続がタイムアウトしました"
        : "Ollamaサーバーへの接続に失敗しました";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
