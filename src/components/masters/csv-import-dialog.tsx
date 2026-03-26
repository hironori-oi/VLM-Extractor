"use client";

import { useState, useCallback } from "react";
import { Upload, FileSpreadsheet, AlertCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface CsvRow {
  value: string;
  aliases: string;
  metadata: string;
}

interface CsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (rows: CsvRow[]) => void;
  isImporting?: boolean;
}

export function CsvImportDialog({
  open,
  onOpenChange,
  onImport,
  isImporting = false,
}: CsvImportDialogProps) {
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");

  const parseCsv = useCallback((text: string) => {
    const lines = text.split("\n").filter((line) => line.trim());
    if (lines.length < 2) {
      setError("ヘッダー行とデータ行が必要です");
      return;
    }

    const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const valueIdx = header.indexOf("value");

    if (valueIdx === -1) {
      setError("\"value\" カラムが必要です");
      return;
    }

    const aliasesIdx = header.indexOf("aliases");
    const metadataIdx = header.indexOf("metadata");

    const parsed: CsvRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const value = cols[valueIdx] ?? "";
      if (!value) continue;

      parsed.push({
        value,
        aliases: aliasesIdx >= 0 ? (cols[aliasesIdx] ?? "") : "",
        metadata: metadataIdx >= 0 ? (cols[metadataIdx] ?? "") : "",
      });
    }

    if (parsed.length === 0) {
      setError("有効なデータ行がありません");
      return;
    }

    setRows(parsed);
    setError(null);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCsv(text);
    };
    reader.readAsText(file);
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setRows([]);
      setError(null);
      setFileName("");
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>CSVインポート</DialogTitle>
          <DialogDescription>
            CSVファイルからマスタレコードを一括インポートします。
            ヘッダー行に「value」カラムが必須です。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {rows.length === 0 ? (
            <label
              htmlFor="csv-file-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors hover:border-primary/50 hover:bg-muted/50"
            >
              <Upload className="h-10 w-10 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">
                CSVファイルを選択
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                value, aliases, metadata カラムに対応
              </p>
              <input
                id="csv-file-input"
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-md bg-muted p-3">
                <FileSpreadsheet className="h-4 w-4" />
                <span className="text-sm font-medium">{fileName}</span>
                <span className="text-sm text-muted-foreground">
                  ({rows.length} 件)
                </span>
              </div>
              <div className="max-h-[300px] overflow-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>値</TableHead>
                      <TableHead>エイリアス</TableHead>
                      <TableHead>メタデータ</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, 20).map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-medium">
                          {row.value}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.aliases || "-"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {row.metadata || "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {rows.length > 20 && (
                  <p className="p-3 text-center text-sm text-muted-foreground">
                    ...他 {rows.length - 20} 件
                  </p>
                )}
              </div>
            </>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            キャンセル
          </Button>
          {rows.length > 0 && (
            <Button
              onClick={() => onImport(rows)}
              disabled={isImporting}
            >
              {isImporting
                ? "インポート中..."
                : `${rows.length} 件をインポート`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
