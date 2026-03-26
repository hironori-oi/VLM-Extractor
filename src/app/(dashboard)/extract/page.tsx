"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ExtractWizard } from "@/components/extract/extract-wizard";
import { StepUpload } from "@/components/extract/step-upload";
import { StepSchema } from "@/components/extract/step-schema";
import { StepExecute } from "@/components/extract/step-execute";
import { StepResult } from "@/components/extract/step-result";
import { useToast } from "@/hooks/use-toast";
import type { Document, ExtractionSchema, ExtractionResult } from "@/types";

type ExecutionStatus = "idle" | "running" | "success" | "error";

export default function ExtractPage() {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null
  );
  const [selectedSchemaId, setSelectedSchemaId] = useState<string | null>(null);
  const [executionStatus, setExecutionStatus] =
    useState<ExecutionStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractionResult | null>(null);

  const { data: documents = [], isLoading: isLoadingDocuments } = useQuery<
    Document[]
  >({
    queryKey: ["documents"],
    queryFn: async () => {
      const res = await fetch("/api/documents");
      if (!res.ok) throw new Error("Failed to fetch documents");
      const json = await res.json();
      return json.data;
    },
  });

  const { data: schemas = [], isLoading: isLoadingSchemas } = useQuery<
    ExtractionSchema[]
  >({
    queryKey: ["schemas"],
    queryFn: async () => {
      const res = await fetch("/api/schemas");
      if (!res.ok) throw new Error("Failed to fetch schemas");
      const json = await res.json();
      return json.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      formData.append("file", files[0]);
      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to upload");
      return res.json();
    },
    onSuccess: (json) => {
      const uploaded = json?.data ?? json;
      if (uploaded?.id) {
        setSelectedDocumentId(uploaded.id);
      }
      toast({ title: "PDFをアップロードしました" });
    },
    onError: () => {
      toast({
        title: "アップロードに失敗しました",
        variant: "destructive",
      });
    },
  });

  const handleExecute = async () => {
    if (!selectedDocumentId || !selectedSchemaId) return;

    setExecutionStatus("running");
    setProgress(0);
    setErrorMessage(null);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return prev;
          }
          return prev + 10;
        });
      }, 500);

      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: selectedDocumentId,
          schema_id: selectedSchemaId,
        }),
      });

      clearInterval(progressInterval);

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err.error?.message ?? err.message ?? "Extraction failed"
        );
      }

      const json = await res.json();
      setProgress(100);
      setResult(json.data?.result ?? json.data);
      setExecutionStatus("success");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "抽出に失敗しました"
      );
      setExecutionStatus("error");
    }
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">単体抽出</h1>
        <p className="text-muted-foreground">
          PDFファイルからスキーマに基づいてデータを抽出します。
        </p>
      </div>

      <ExtractWizard currentStep={currentStep}>
        {currentStep === 0 && (
          <StepUpload
            documents={documents}
            isLoadingDocuments={isLoadingDocuments}
            selectedDocumentId={selectedDocumentId}
            onSelectDocument={setSelectedDocumentId}
            onUpload={(files) => uploadMutation.mutate(files)}
            isUploading={uploadMutation.isPending}
            onNext={() => setCurrentStep(1)}
          />
        )}
        {currentStep === 1 && (
          <StepSchema
            schemas={schemas}
            isLoading={isLoadingSchemas}
            selectedSchemaId={selectedSchemaId}
            onSelectSchema={setSelectedSchemaId}
            onNext={() => setCurrentStep(2)}
            onBack={() => setCurrentStep(0)}
          />
        )}
        {currentStep === 2 && (
          <StepExecute
            status={executionStatus}
            progress={progress}
            errorMessage={errorMessage}
            onExecute={handleExecute}
            onNext={() => setCurrentStep(3)}
            onBack={() => setCurrentStep(1)}
          />
        )}
        {currentStep === 3 && <StepResult result={result} />}
      </ExtractWizard>
    </>
  );
}
