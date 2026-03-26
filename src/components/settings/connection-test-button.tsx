"use client";

import { useState } from "react";
import { Zap, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

interface ConnectionTestButtonProps {
  onTest: () => Promise<boolean>;
  label?: string;
}

type TestStatus = "idle" | "testing" | "success" | "error";

export function ConnectionTestButton({
  onTest,
  label = "接続テスト",
}: ConnectionTestButtonProps) {
  const [status, setStatus] = useState<TestStatus>("idle");

  const handleTest = async () => {
    setStatus("testing");
    try {
      const success = await onTest();
      setStatus(success ? "success" : "error");
    } catch {
      setStatus("error");
    }
    setTimeout(() => setStatus("idle"), 3000);
  };

  const statusConfig = {
    idle: { icon: Zap, text: label, variant: "outline" as const },
    testing: { icon: Loader2, text: "テスト中...", variant: "outline" as const },
    success: { icon: Check, text: "接続成功", variant: "outline" as const },
    error: { icon: X, text: "接続失敗", variant: "outline" as const },
  };

  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Button
      variant={config.variant}
      size="sm"
      onClick={handleTest}
      disabled={status === "testing"}
      className={cn(
        status === "success" && "border-green-500 text-green-600",
        status === "error" && "border-destructive text-destructive"
      )}
    >
      <Icon
        className={cn("h-4 w-4", status === "testing" && "animate-spin")}
      />
      {config.text}
    </Button>
  );
}
