"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MasterRecord } from "@/types";

interface CsvExportButtonProps {
  records: MasterRecord[];
  datasetName: string;
}

export function CsvExportButton({
  records,
  datasetName,
}: CsvExportButtonProps) {
  const handleExport = () => {
    const bom = "\uFEFF";
    const header = "value,aliases,metadata";
    const rows = records.map((r) => {
      const aliases = r.aliases?.join(";") ?? "";
      const metadata = r.metadata ? JSON.stringify(r.metadata) : "";
      return `"${r.value}","${aliases}","${metadata}"`;
    });

    const csv = bom + [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${datasetName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Button variant="outline" size="sm" onClick={handleExport}>
      <Download className="h-4 w-4" />
      CSVエクスポート
    </Button>
  );
}
