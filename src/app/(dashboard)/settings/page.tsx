"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AiModelConfig } from "@/components/settings/ai-model-config";
import { CascadeConfigPanel } from "@/components/settings/cascade-config";
import { ConfidenceThresholdConfig } from "@/components/settings/confidence-threshold-config";
import { UsageSummaryCards } from "@/components/settings/usage-summary-cards";
import { UsageByModel } from "@/components/settings/usage-by-model";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCascadeConfig,
  useUpdateCascadeConfig,
  useConfidenceThresholds,
  useUpdateConfidenceThresholds,
} from "@/hooks/use-cascade-settings";
import { useFeedbackStats } from "@/hooks/use-feedback-stats";
import { CorrectionStats } from "@/components/feedback/correction-stats";
import { S3Config as S3ConfigPanel } from "@/components/settings/s3-config";
import { PromptImprovements } from "@/components/feedback/prompt-improvements";
import type { CascadeConfig } from "@/types/cascade";
import type { ConfidenceThreshold } from "@/types/cascade";

interface UsageResponse {
  period: string;
  summary: {
    total_calls: number;
    total_input_tokens: number;
    total_output_tokens: number;
    total_cost: number;
  };
  by_model: Array<{
    provider: string;
    model_id: string;
    call_count: number;
    input_tokens: number;
    output_tokens: number;
    estimated_cost: number;
  }>;
}

interface SettingsResponse {
  models: Array<{
    id: string;
    provider: string;
    model_id: string;
    base_url: string | null;
    role: string;
    is_active: boolean;
    has_api_key: boolean;
  }>;
  templates: Array<{
    id: string;
    name: string;
    template_type: string;
    content: string;
    is_default: boolean;
  }>;
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [ollamaUrl, setOllamaUrl] = useState("http://localhost:11434");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [extractionPrompt, setExtractionPrompt] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [usagePeriod, setUsagePeriod] = useState("30d");
  const [feedbackPeriod, setFeedbackPeriod] = useState("30d");

  const { data: settings, isLoading } = useQuery<SettingsResponse>({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      if (!res.ok) throw new Error("Failed to fetch settings");
      const json = await res.json();
      return json.data ?? { models: [], templates: [] };
    },
  });

  useEffect(() => {
    if (settings && !initialized) {
      const openaiConfig = settings.models?.find(
        (m) => m.provider === "openai" && m.is_active
      );
      const ollamaConfig = settings.models?.find(
        (m) => m.provider === "ollama"
      );
      const sysTemplate = settings.templates?.find(
        (t) => t.template_type === "system"
      );
      const extTemplate = settings.templates?.find(
        (t) => t.template_type === "extraction"
      );

      if (openaiConfig) {
        setOpenaiModel(openaiConfig.model_id);
        setHasExistingKey(openaiConfig.has_api_key);
      }
      if (ollamaConfig?.base_url) {
        setOllamaUrl(ollamaConfig.base_url);
      }
      if (sysTemplate) {
        setSystemPrompt(sysTemplate.content);
      }
      if (extTemplate) {
        setExtractionPrompt(extTemplate.content);
      }
      setInitialized(true);
    }
  }, [settings, initialized]);

  const saveMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast({ title: "設定を保存しました" });
    },
    onError: () => {
      toast({ title: "設定の保存に失敗しました", variant: "destructive" });
    },
  });

  const handleSaveAi = () => {
    saveMutation.mutate({
      provider: "openai",
      model_id: openaiModel,
      api_key: openaiApiKey || undefined,
      role: "screening",
      is_active: true,
    });
  };

  // Usage data query
  const { data: usageData, isLoading: isUsageLoading } = useQuery<UsageResponse>({
    queryKey: ["usage", usagePeriod],
    queryFn: async () => {
      const res = await fetch(`/api/settings/usage?period=${usagePeriod}`);
      if (!res.ok) throw new Error("Failed to fetch usage data");
      const json = await res.json();
      return json.data;
    },
  });

  // Feedback stats
  const { data: feedbackStats, isLoading: isFeedbackLoading } = useFeedbackStats({
    period: feedbackPeriod,
  });

  // Cascade settings hooks
  const { data: cascadeConfig } = useCascadeConfig();
  const updateCascadeMutation = useUpdateCascadeConfig();
  const { data: confidenceThresholds } = useConfidenceThresholds();
  const updateThresholdsMutation = useUpdateConfidenceThresholds();

  const handleSaveCascade = (config: CascadeConfig) => {
    updateCascadeMutation.mutate(config, {
      onSuccess: () => toast({ title: "カスケード設定を保存しました" }),
      onError: () => toast({ title: "カスケード設定の保存に失敗しました", variant: "destructive" }),
    });
  };

  const handleSaveThresholds = (thresholds: ConfidenceThreshold) => {
    updateThresholdsMutation.mutate(thresholds, {
      onSuccess: () => toast({ title: "閾値設定を保存しました" }),
      onError: () => toast({ title: "閾値設定の保存に失敗しました", variant: "destructive" }),
    });
  };

  // S3 config
  const { data: s3Config } = useQuery({
    queryKey: ["s3-config"],
    queryFn: async () => {
      const res = await fetch("/api/settings/s3");
      if (!res.ok) throw new Error("Failed to fetch S3 config");
      const json = await res.json();
      return json.data;
    },
  });

  const saveS3Mutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/settings/s3", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to save S3 config");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["s3-config"] });
      toast({ title: "S3設定を保存しました" });
    },
    onError: () => {
      toast({ title: "S3設定の保存に失敗しました", variant: "destructive" });
    },
  });

  const savePromptMutation = useMutation({
    mutationFn: async (data: { systemPrompt?: string; extractionPrompt?: string }) => {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to save prompts");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast({ title: "プロンプトを保存しました" });
    },
    onError: () => {
      toast({ title: "プロンプトの保存に失敗しました", variant: "destructive" });
    },
  });

  const handleSavePrompt = () => {
    savePromptMutation.mutate({ systemPrompt, extractionPrompt });
  };

  const handleTestOpenai = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "openai",
          model_id: openaiModel,
          api_key: openaiApiKey,
        }),
      });
      if (!res.ok) return false;
      const json = await res.json();
      return json.data?.success === true;
    } catch {
      return false;
    }
  };

  const handleTestOllama = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "ollama",
          model_id: "llava",
          base_url: ollamaUrl,
        }),
      });
      if (!res.ok) return false;
      const json = await res.json();
      return json.data?.success === true;
    } catch {
      return false;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">設定</h1>
          <p className="text-muted-foreground">
            AIモデルとプロンプトの設定を管理します。
          </p>
        </div>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">設定</h1>
        <p className="text-muted-foreground">
          AIモデルとプロンプトの設定を管理します。
        </p>
      </div>

      <Tabs defaultValue="ai-model" className="space-y-6">
        <TabsList>
          <TabsTrigger value="ai-model">AIモデル設定</TabsTrigger>
          <TabsTrigger value="cascade">カスケード抽出</TabsTrigger>
          <TabsTrigger value="prompt">プロンプト設定</TabsTrigger>
          <TabsTrigger value="usage">コスト管理</TabsTrigger>
          <TabsTrigger value="feedback">フィードバック</TabsTrigger>
          <TabsTrigger value="s3">S3連携</TabsTrigger>
        </TabsList>

        <TabsContent value="ai-model">
          <AiModelConfig
            openaiApiKey={openaiApiKey}
            onOpenaiApiKeyChange={setOpenaiApiKey}
            hasExistingKey={hasExistingKey}
            openaiModel={openaiModel}
            onOpenaiModelChange={setOpenaiModel}
            ollamaUrl={ollamaUrl}
            onOllamaUrlChange={setOllamaUrl}
            onSave={handleSaveAi}
            isSaving={saveMutation.isPending}
            onTestOpenai={handleTestOpenai}
            onTestOllama={handleTestOllama}
          />
        </TabsContent>

        <TabsContent value="cascade">
          <div className="space-y-6">
            {cascadeConfig && (
              <CascadeConfigPanel
                config={cascadeConfig}
                onSave={handleSaveCascade}
                isSaving={updateCascadeMutation.isPending}
              />
            )}
            {confidenceThresholds && (
              <ConfidenceThresholdConfig
                thresholds={confidenceThresholds}
                onSave={handleSaveThresholds}
                isSaving={updateThresholdsMutation.isPending}
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="usage">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">API使用状況</h2>
                <p className="text-sm text-muted-foreground">
                  トークン使用量と推定コストの確認
                </p>
              </div>
              <Select value={usagePeriod} onValueChange={setUsagePeriod}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">過去7日間</SelectItem>
                  <SelectItem value="30d">過去30日間</SelectItem>
                  <SelectItem value="all">全期間</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isUsageLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : usageData ? (
              <>
                <UsageSummaryCards
                  summary={usageData.summary}
                  period={usageData.period}
                />
                <UsageByModel models={usageData.by_model} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                使用データの取得に失敗しました。
              </p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="feedback">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">修正パターン統計</h2>
                <p className="text-sm text-muted-foreground">
                  フィールド別の修正頻度と修正種別の分析
                </p>
              </div>
              <Select value={feedbackPeriod} onValueChange={setFeedbackPeriod}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">過去7日間</SelectItem>
                  <SelectItem value="30d">過去30日間</SelectItem>
                  <SelectItem value="all">全期間</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {isFeedbackLoading ? (
              <Skeleton className="h-[300px] w-full" />
            ) : feedbackStats ? (
              <CorrectionStats stats={feedbackStats} />
            ) : (
              <p className="text-sm text-muted-foreground">
                フィードバックデータの取得に失敗しました。
              </p>
            )}

            <PromptImprovements />
          </div>
        </TabsContent>

        <TabsContent value="prompt">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  システムプロンプト
                </CardTitle>
                <CardDescription>
                  AIモデルの基本動作を制御するシステムプロンプト
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={8}
                  placeholder="システムプロンプトを入力..."
                  className="font-mono text-sm"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  抽出プロンプト
                </CardTitle>
                <CardDescription>
                  データ抽出時に使用するプロンプトテンプレート
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={extractionPrompt}
                  onChange={(e) => setExtractionPrompt(e.target.value)}
                  rows={8}
                  placeholder="抽出プロンプトを入力..."
                  className="font-mono text-sm"
                />
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button
                onClick={handleSavePrompt}
                disabled={savePromptMutation.isPending}
              >
                {savePromptMutation.isPending ? "保存中..." : "プロンプトを保存"}
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="s3">
          <S3ConfigPanel
            initialData={s3Config ?? null}
            onSave={(data) => saveS3Mutation.mutate(data)}
            isSaving={saveS3Mutation.isPending}
          />
        </TabsContent>
      </Tabs>
    </>
  );
}
