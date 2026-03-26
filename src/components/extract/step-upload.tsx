"use client";

import { useState } from "react";
import { FileText, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UploadDropzone } from "@/components/documents/upload-dropzone";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils/cn";
import type { Document } from "@/types";

interface StepUploadProps {
  documents: Document[];
  isLoadingDocuments: boolean;
  selectedDocumentId: string | null;
  onSelectDocument: (id: string) => void;
  onUpload: (files: File[]) => void;
  isUploading: boolean;
  onNext: () => void;
}

export function StepUpload({
  documents,
  isLoadingDocuments,
  selectedDocumentId,
  onSelectDocument,
  onUpload,
  isUploading,
  onNext,
}: StepUploadProps) {
  const [mode, setMode] = useState<"upload" | "select">("upload");

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Button
          variant={mode === "upload" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("upload")}
        >
          新規アップロード
        </Button>
        <Button
          variant={mode === "select" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("select")}
        >
          既存PDFから選択
        </Button>
      </div>

      {mode === "upload" ? (
        <UploadDropzone
          onUpload={onUpload}
          isUploading={isUploading}
          maxFiles={1}
        />
      ) : (
        <div className="space-y-2">
          {isLoadingDocuments ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))
          ) : documents.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              アップロード済みのPDFがありません
            </p>
          ) : (
            documents.map((doc) => (
              <Card
                key={doc.id}
                className={cn(
                  "cursor-pointer transition-colors",
                  selectedDocumentId === doc.id
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/50"
                )}
                onClick={() => onSelectDocument(doc.id)}
              >
                <CardContent className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{doc.file_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {doc.page_count ?? "?"}ページ
                      </p>
                    </div>
                  </div>
                  {selectedDocumentId === doc.id && (
                    <Check className="h-4 w-4 text-primary" />
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      <div className="flex justify-end">
        <Button
          onClick={onNext}
          disabled={!selectedDocumentId}
        >
          次へ
        </Button>
      </div>
    </div>
  );
}
