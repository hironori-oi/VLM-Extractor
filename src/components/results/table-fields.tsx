"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfidenceBadge } from "./confidence-badge";
import { MasterMatchIndicator } from "./master-match-indicator";
import { InlineEditor } from "./inline-editor";
import { MasterCandidateSelector } from "./master-candidate-selector";

interface TableFieldColumn {
  key: string;
  displayName: string;
  masterMatch?: boolean;
}

interface TableFieldRow {
  rowIndex: number;
  values: Record<
    string,
    {
      value: string;
      confidence: number;
      masterMatch?: {
        matched: boolean;
        matchedValue?: string;
        candidates?: { value: string; similarity: number }[];
      } | null;
    }
  >;
}

interface TableFieldsProps {
  columns: TableFieldColumn[];
  rows: TableFieldRow[];
  onCellUpdate: (rowIndex: number, key: string, newValue: string) => void;
}

export function TableFields({
  columns,
  rows,
  onCellUpdate,
}: TableFieldsProps) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        テーブル項目はありません
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[50px]">#</TableHead>
          {columns.map((col) => (
            <TableHead key={col.key}>{col.displayName}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.rowIndex}>
            <TableCell className="text-muted-foreground">
              {row.rowIndex + 1}
            </TableCell>
            {columns.map((col) => {
              const cell = row.values[col.key];
              if (!cell) {
                return <TableCell key={col.key}>-</TableCell>;
              }
              return (
                <TableCell key={col.key}>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <InlineEditor
                        value={cell.value}
                        onSave={(v) =>
                          onCellUpdate(row.rowIndex, col.key, v)
                        }
                        hasError={
                          cell.masterMatch
                            ? !cell.masterMatch.matched
                            : false
                        }
                      />
                      {cell.masterMatch && (
                        <MasterMatchIndicator
                          matched={cell.masterMatch.matched}
                          matchedValue={cell.masterMatch.matchedValue}
                        />
                      )}
                      <ConfidenceBadge score={cell.confidence} />
                    </div>
                    {cell.masterMatch &&
                      !cell.masterMatch.matched &&
                      cell.masterMatch.candidates &&
                      cell.masterMatch.candidates.length > 0 && (
                        <MasterCandidateSelector
                          candidates={cell.masterMatch.candidates}
                          onSelect={(v) =>
                            onCellUpdate(row.rowIndex, col.key, v)
                          }
                        />
                      )}
                  </div>
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
