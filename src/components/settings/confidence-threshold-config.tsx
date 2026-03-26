"use client";

import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ConfidenceThreshold } from "@/types/cascade";

interface ThresholdSliderProps {
  id: string;
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

function ThresholdSlider({
  id,
  label,
  description,
  value,
  onChange,
  disabled,
}: ThresholdSliderProps) {
  const percent = Math.round(value * 100);

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-sm font-medium">{percent}%</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min="0"
          max="100"
          step="5"
          value={percent}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 accent-primary dark:bg-gray-700"
          disabled={disabled}
        />
        <Input
          type="number"
          min="0"
          max="100"
          step="5"
          value={percent}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (v >= 0 && v <= 100) onChange(v / 100);
          }}
          className="w-20"
          disabled={disabled}
        />
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

interface ConfidenceThresholdConfigProps {
  thresholds: ConfidenceThreshold;
  onSave: (thresholds: ConfidenceThreshold) => void;
  isSaving?: boolean;
}

export function ConfidenceThresholdConfig({
  thresholds,
  onSave,
  isSaving = false,
}: ConfidenceThresholdConfigProps) {
  const [stage2Trigger, setStage2Trigger] = useState(thresholds.stage2_trigger);
  const [manualReview, setManualReview] = useState(thresholds.manual_review);
  const [autoConfirm, setAutoConfirm] = useState(thresholds.auto_confirm);

  useEffect(() => {
    setStage2Trigger(thresholds.stage2_trigger);
    setManualReview(thresholds.manual_review);
    setAutoConfirm(thresholds.auto_confirm);
  }, [thresholds]);

  const handleSave = () => {
    onSave({
      stage2_trigger: stage2Trigger,
      manual_review: manualReview,
      auto_confirm: autoConfirm,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">信頼度閾値設定</CardTitle>
        <CardDescription>
          各処理段階の信頼度閾値をカスタマイズします
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ThresholdSlider
          id="stage2-trigger"
          label="Stage 2 再抽出閾値"
          description="この閾値未満のフィールドがStage 2で再抽出されます"
          value={stage2Trigger}
          onChange={setStage2Trigger}
        />

        <ThresholdSlider
          id="manual-review"
          label="手動確認閾値"
          description="この閾値未満のフィールドに要確認フラグが表示されます"
          value={manualReview}
          onChange={setManualReview}
        />

        <ThresholdSlider
          id="auto-confirm"
          label="自動確認閾値"
          description="この閾値以上のフィールドは自動で確認済みになります"
          value={autoConfirm}
          onChange={setAutoConfirm}
        />

        {/* Preview */}
        <div className="rounded-md border p-3">
          <p className="mb-2 text-sm font-medium">閾値プレビュー</p>
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              {Math.round(autoConfirm * 100)}% 以上: 自動確認
            </p>
            <p>
              {Math.round(manualReview * 100)}% - {Math.round(autoConfirm * 100)}%: 通常表示
            </p>
            <p>
              {Math.round(stage2Trigger * 100)}% - {Math.round(manualReview * 100)}%: 要確認フラグ
            </p>
            <p>
              {Math.round(stage2Trigger * 100)}% 未満: Stage 2 再抽出 + 要確認
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "保存中..." : "閾値を保存"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
