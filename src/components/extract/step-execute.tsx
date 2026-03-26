"use client";

import { Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type ExecutionStatus = "idle" | "running" | "success" | "error";

interface StepExecuteProps {
  status: ExecutionStatus;
  progress: number;
  errorMessage?: string | null;
  onExecute: () => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepExecute({
  status,
  progress,
  errorMessage,
  onExecute,
  onNext,
  onBack,
}: StepExecuteProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col items-center justify-center p-12">
          {status === "idle" && (
            <>
              <p className="text-sm text-muted-foreground mb-4">
                PDFからデータを抽出します。
              </p>
              <Button onClick={onExecute}>抽出を実行</Button>
            </>
          )}

          {status === "running" && (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="mt-4 text-sm font-medium">抽出中...</p>
              <div className="mt-4 h-2 w-64 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {progress}% 完了
              </p>
            </>
          )}

          {status === "success" && (
            <>
              <CheckCircle className="h-12 w-12 text-green-500" />
              <p className="mt-4 text-sm font-medium">
                抽出が完了しました
              </p>
            </>
          )}

          {status === "error" && (
            <>
              <AlertCircle className="h-12 w-12 text-destructive" />
              <p className="mt-4 text-sm font-medium">
                抽出に失敗しました
              </p>
              {errorMessage && (
                <p className="mt-2 text-xs text-destructive">
                  {errorMessage}
                </p>
              )}
              <Button
                variant="outline"
                className="mt-4"
                onClick={onExecute}
              >
                再試行
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={onBack}
          disabled={status === "running"}
        >
          戻る
        </Button>
        {status === "success" && (
          <Button onClick={onNext}>結果を確認</Button>
        )}
      </div>
    </div>
  );
}
