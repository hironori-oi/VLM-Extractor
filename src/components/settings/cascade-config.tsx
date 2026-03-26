"use client";

import { useState, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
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
import type { CascadeConfig } from "@/types/cascade";

// Re-use AiProvider type name but define locally to avoid import conflicts
type Provider = "openai" | "anthropic" | "google" | "ollama";

const providerModels: Record<Provider, string[]> = {
  openai: ["gpt-4o-mini", "gpt-4o"],
  anthropic: ["claude-sonnet-4-20250514", "claude-opus-4-20250514"],
  google: ["gemini-2.5-flash", "gemini-2.5-pro"],
  ollama: ["llava", "llava:13b"],
};

interface CascadeConfigProps {
  config: CascadeConfig;
  onSave: (config: CascadeConfig) => void;
  isSaving?: boolean;
}

export function CascadeConfigPanel({
  config,
  onSave,
  isSaving = false,
}: CascadeConfigProps) {
  const [enabled, setEnabled] = useState(config.enabled);
  const [threshold, setThreshold] = useState(config.confidence_threshold);
  const [stage1Provider, setStage1Provider] = useState<Provider>(
    config.stage1.provider as Provider
  );
  const [stage1Model, setStage1Model] = useState(config.stage1.model_id);
  const [stage2Provider, setStage2Provider] = useState<Provider>(
    config.stage2.provider as Provider
  );
  const [stage2Model, setStage2Model] = useState(config.stage2.model_id);

  useEffect(() => {
    setEnabled(config.enabled);
    setThreshold(config.confidence_threshold);
    setStage1Provider(config.stage1.provider as Provider);
    setStage1Model(config.stage1.model_id);
    setStage2Provider(config.stage2.provider as Provider);
    setStage2Model(config.stage2.model_id);
  }, [config]);

  const handleSave = () => {
    onSave({
      enabled,
      confidence_threshold: threshold,
      stage1: { provider: stage1Provider, model_id: stage1Model },
      stage2: { provider: stage2Provider, model_id: stage2Model },
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">カスケード抽出</CardTitle>
            <CardDescription>
              Stage 1（高速）で信頼度が低いフィールドをStage 2（高精度）で再抽出します
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="cascade-enabled" className="text-sm">
              {enabled ? "有効" : "無効"}
            </Label>
            <Switch
              id="cascade-enabled"
              checked={enabled}
              onCheckedChange={setEnabled}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Confidence Threshold */}
        <div className="grid gap-2">
          <Label htmlFor="confidence-threshold">
            信頼度閾値 ({Math.round(threshold * 100)}%)
          </Label>
          <div className="flex items-center gap-3">
            <input
              id="confidence-threshold"
              type="range"
              min="0"
              max="100"
              value={Math.round(threshold * 100)}
              onChange={(e) => setThreshold(Number(e.target.value) / 100)}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-primary dark:bg-gray-700"
              disabled={!enabled}
            />
            <Input
              type="number"
              min="0"
              max="100"
              step="5"
              value={Math.round(threshold * 100)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (v >= 0 && v <= 100) setThreshold(v / 100);
              }}
              className="w-20"
              disabled={!enabled}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            この閾値未満のフィールドがStage 2で再抽出されます
          </p>
        </div>

        <Separator />

        {/* Stage 1 Model */}
        <div className="space-y-3">
          <Label className="font-medium">Stage 1（高速モデル）</Label>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="stage1-provider" className="text-sm text-muted-foreground">
                プロバイダー
              </Label>
              <Select
                value={stage1Provider}
                onValueChange={(v: Provider) => {
                  setStage1Provider(v);
                  setStage1Model(providerModels[v][0]);
                }}
                disabled={!enabled}
              >
                <SelectTrigger id="stage1-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="ollama">Ollama</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="stage1-model" className="text-sm text-muted-foreground">
                モデル
              </Label>
              <Select
                value={stage1Model}
                onValueChange={setStage1Model}
                disabled={!enabled}
              >
                <SelectTrigger id="stage1-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providerModels[stage1Provider].map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <Separator />

        {/* Stage 2 Model */}
        <div className="space-y-3">
          <Label className="font-medium">Stage 2（高精度モデル）</Label>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="stage2-provider" className="text-sm text-muted-foreground">
                プロバイダー
              </Label>
              <Select
                value={stage2Provider}
                onValueChange={(v: Provider) => {
                  setStage2Provider(v);
                  setStage2Model(providerModels[v][1] ?? providerModels[v][0]);
                }}
                disabled={!enabled}
              >
                <SelectTrigger id="stage2-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="anthropic">Anthropic</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="ollama">Ollama</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="stage2-model" className="text-sm text-muted-foreground">
                モデル
              </Label>
              <Select
                value={stage2Model}
                onValueChange={setStage2Model}
                disabled={!enabled}
              >
                <SelectTrigger id="stage2-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providerModels[stage2Provider].map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <Separator />

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "保存中..." : "カスケード設定を保存"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
