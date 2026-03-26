"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ExportFormat = "csv-utf8" | "csv-sjis" | "excel";

interface ExportButtonProps {
  onExport: (encoding: string) => void;
  onExportExcel?: () => void;
  isExporting?: boolean;
}

export function ExportButton({
  onExport,
  onExportExcel,
  isExporting = false,
}: ExportButtonProps) {
  const [format, setFormat] = useState<ExportFormat>("csv-utf8");

  const handleExport = () => {
    if (format === "excel" && onExportExcel) {
      onExportExcel();
    } else if (format === "csv-sjis") {
      onExport("shift-jis");
    } else {
      onExport("utf-8");
    }
  };

  const label =
    format === "excel"
      ? "Excelエクスポート"
      : "CSVエクスポート";

  return (
    <div className="flex items-center gap-2">
      <Select
        value={format}
        onValueChange={(v) => setFormat(v as ExportFormat)}
      >
        <SelectTrigger className="h-9 w-[150px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="csv-utf8">CSV (UTF-8)</SelectItem>
          <SelectItem value="csv-sjis">CSV (Shift_JIS)</SelectItem>
          {onExportExcel && (
            <SelectItem value="excel">Excel (.xlsx)</SelectItem>
          )}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        onClick={handleExport}
        disabled={isExporting}
      >
        <Download className="h-4 w-4" />
        {isExporting ? "エクスポート中..." : label}
      </Button>
    </div>
  );
}
