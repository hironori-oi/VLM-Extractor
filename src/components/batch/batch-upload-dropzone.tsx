"use client";

import { useCallback, useState, useRef } from "react";
import { Upload, FileUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface BatchUploadDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  maxFiles?: number;
  disabled?: boolean;
}

export function BatchUploadDropzone({
  onFilesSelected,
  maxFiles = 50,
  disabled = false,
}: BatchUploadDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (!disabled) setIsDragging(true);
    },
    [disabled]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (disabled) return;

      const droppedFiles = Array.from(e.dataTransfer.files).filter(
        (f) => f.type === "application/pdf"
      );
      if (droppedFiles.length > 0) {
        onFilesSelected(droppedFiles.slice(0, maxFiles));
      }
    },
    [disabled, maxFiles, onFilesSelected]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(e.target.files ?? []);
      if (selected.length > 0) {
        onFilesSelected(selected.slice(0, maxFiles));
      }
      // Reset input
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    },
    [maxFiles, onFilesSelected]
  );

  const handleClick = () => {
    if (!disabled) {
      inputRef.current?.click();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors cursor-pointer",
        isDragging
          ? "border-primary bg-primary/5"
          : "border-muted-foreground/25 hover:border-muted-foreground/50",
        disabled && "pointer-events-none opacity-50"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") handleClick();
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        multiple
        className="hidden"
        onChange={handleInputChange}
        disabled={disabled}
      />
      {isDragging ? (
        <FileUp className="h-10 w-10 text-primary" />
      ) : (
        <Upload className="h-10 w-10 text-muted-foreground/40" />
      )}
      <p className="mt-4 text-sm font-medium">
        {isDragging
          ? "ファイルをドロップしてアップロード"
          : "PDFファイルをドラッグ&ドロップ、またはクリックして選択"}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        最大{maxFiles}ファイル / 1ファイル30MBまで / PDFのみ
      </p>
    </div>
  );
}
