"use client";

import { cn } from "@/lib/utils/cn";
import { Check } from "lucide-react";

const steps = [
  { label: "PDF選択", description: "PDFファイルを選択" },
  { label: "スキーマ選択", description: "抽出スキーマを選択" },
  { label: "抽出実行", description: "データ抽出を実行" },
  { label: "結果確認", description: "抽出結果を確認" },
];

interface ExtractWizardProps {
  currentStep: number;
  children: React.ReactNode;
}

export function ExtractWizard({ currentStep, children }: ExtractWizardProps) {
  return (
    <div className="space-y-8">
      {/* Step indicator */}
      <nav aria-label="Progress">
        <ol className="flex items-center">
          {steps.map((step, index) => (
            <li
              key={step.label}
              className={cn(
                "relative flex-1",
                index < steps.length - 1 && "pr-8 sm:pr-20"
              )}
            >
              <div className="flex items-center">
                <div
                  className={cn(
                    "relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold",
                    index < currentStep
                      ? "border-primary bg-primary text-primary-foreground"
                      : index === currentStep
                        ? "border-primary text-primary"
                        : "border-muted-foreground/25 text-muted-foreground"
                  )}
                >
                  {index < currentStep ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    index + 1
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={cn(
                      "absolute top-4 left-8 -right-0 h-0.5 sm:left-12",
                      index < currentStep ? "bg-primary" : "bg-muted"
                    )}
                  />
                )}
              </div>
              <div className="mt-2 hidden sm:block">
                <p
                  className={cn(
                    "text-xs font-medium",
                    index <= currentStep
                      ? "text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {step.label}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </nav>

      {/* Step content */}
      <div>{children}</div>
    </div>
  );
}
