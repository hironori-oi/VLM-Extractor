"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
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
import { Separator } from "@/components/ui/separator";
import { ConnectionTestButton } from "./connection-test-button";

interface AiModelConfigProps {
  openaiApiKey: string;
  onOpenaiApiKeyChange: (key: string) => void;
  hasExistingKey?: boolean;
  openaiModel: string;
  onOpenaiModelChange: (model: string) => void;
  ollamaUrl: string;
  onOllamaUrlChange: (url: string) => void;
  onSave: () => void;
  isSaving?: boolean;
  onTestOpenai: () => Promise<boolean>;
  onTestOllama: () => Promise<boolean>;
}

export function AiModelConfig({
  openaiApiKey,
  onOpenaiApiKeyChange,
  hasExistingKey = false,
  openaiModel,
  onOpenaiModelChange,
  ollamaUrl,
  onOllamaUrlChange,
  onSave,
  isSaving = false,
  onTestOpenai,
  onTestOllama,
}: AiModelConfigProps) {
  const [showApiKey, setShowApiKey] = useState(false);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">OpenAI</CardTitle>
          <CardDescription>
            OpenAI APIの接続設定とモデル選択
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="openai-api-key">APIキー</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="openai-api-key"
                  type={showApiKey ? "text" : "password"}
                  placeholder={hasExistingKey && !openaiApiKey ? "設定済み（変更する場合は入力）" : "sk-..."}
                  value={openaiApiKey}
                  onChange={(e) => onOpenaiApiKeyChange(e.target.value)}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <ConnectionTestButton onTest={onTestOpenai} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="openai-model">モデル</Label>
            <Select value={openaiModel} onValueChange={onOpenaiModelChange}>
              <SelectTrigger id="openai-model">
                <SelectValue placeholder="モデルを選択" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gpt-4o-mini">gpt-4o-mini</SelectItem>
                <SelectItem value="gpt-4o">gpt-4o</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ollama</CardTitle>
          <CardDescription>
            ローカルLLMの接続設定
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
                value={ollamaUrl}
                onChange={(e) => onOllamaUrlChange(e.target.value)}
                className="flex-1"
              />
              <ConnectionTestButton onTest={onTestOllama} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <div className="flex justify-end">
        <Button onClick={onSave} disabled={isSaving}>
          {isSaving ? "保存中..." : "設定を保存"}
        </Button>
      </div>
    </div>
  );
}
