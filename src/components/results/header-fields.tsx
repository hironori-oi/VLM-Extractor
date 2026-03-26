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

interface HeaderFieldData {
  key: string;
  displayName: string;
  value: string;
  confidence: number;
  masterMatch?: { matched: boolean; matchedValue?: string } | null;
}

interface HeaderFieldsProps {
  fields: HeaderFieldData[];
  onFieldUpdate: (key: string, newValue: string) => void;
}

export function HeaderFields({ fields, onFieldUpdate }: HeaderFieldsProps) {
  if (fields.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        ヘッダー項目はありません
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[180px]">フィールド</TableHead>
          <TableHead>値</TableHead>
          <TableHead className="w-[100px] text-center">信頼度</TableHead>
          <TableHead className="w-[80px] text-center">照合</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {fields.map((field) => (
          <TableRow key={field.key}>
            <TableCell className="font-medium text-sm">
              {field.displayName}
            </TableCell>
            <TableCell>
              <InlineEditor
                value={field.value}
                onSave={(newValue) => onFieldUpdate(field.key, newValue)}
                hasError={field.masterMatch ? !field.masterMatch.matched : false}
              />
            </TableCell>
            <TableCell className="text-center">
              <ConfidenceBadge score={field.confidence} />
            </TableCell>
            <TableCell className="text-center">
              {field.masterMatch && (
                <MasterMatchIndicator
                  matched={field.masterMatch.matched}
                  matchedValue={field.masterMatch.matchedValue}
                />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
