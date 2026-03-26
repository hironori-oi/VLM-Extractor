"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConnectionTestButton } from "./connection-test-button";
import { useOllamaModels } from "@/hooks/use-ollama-models";
import { cn } from "@/lib/utils/cn";

interface OllamaConfigProps {
  baseUrl: string;
  onBaseUrlChange: (url: string) => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  onTest: () => Promise<boolean>;
}

export function OllamaConfig({
  baseUrl,
  onBaseUrlChange,
  selectedModel,
  onModelChange,
  onTest,
}: OllamaConfigProps) {
  const [fetchEnabled, setFetchEnabled] = useState(false);
  const { data: models, isLoading, refetch } = useOllamaModels(baseUrl, fetchEnabled);

  const handleRefresh = () => {
    setFetchEnabled(true);
    refetch();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ollama</CardTitle>
        <CardDescription>
          ローカルLLMの接続設定とモデル選択
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="ollama-url">接続URL</Label>
          <div className="flex gap-2">
            <Input
              id="ollama-url"
              type="url"
              placeholder="http://localhost:11434"
              value={baseUrl}
              onChange={(e) => onBaseUrlChange(e.target.value)}
              className="flex-1"
            />
            <ConnectionTestButton onTest={onTest} />
          </div>
        </div>
        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="ollama-model">モデル</Label>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
            >
              <RefreshCw
                className={cn("h-3 w-3 mr-1", isLoading && "animate-spin")}
              />
              モデル一覧を取得
            </Button>
          </div>
          <Select value={selectedModel} onValueChange={onModelChange}>
            <SelectTrigger id="ollama-model">
              <SelectValue placeholder="モデルを選択（先にモデル一覧を取得）" />
            </SelectTrigger>
            <SelectContent>
              {models && models.length > 0 ? (
                models.map((m) => (
                  <SelectItem key={m.name} value={m.name}>
                    {m.name}
                  </SelectItem>
                ))
              ) : (
                <SelectItem value="_none" disabled>
                  {isLoading ? "読み込み中..." : "モデルが見つかりません"}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
