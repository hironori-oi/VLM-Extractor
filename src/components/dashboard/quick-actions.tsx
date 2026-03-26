"use client";

import { useRouter } from "next/navigation";
import { Upload, FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function QuickActions() {
  const router = useRouter();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">クイックアクション</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => router.push("/extract")}
        >
          <Upload className="h-4 w-4" />
          新規抽出
        </Button>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => router.push("/schemas")}
        >
          <Plus className="h-4 w-4" />
          スキーマ作成
        </Button>
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => router.push("/documents")}
        >
          <FileText className="h-4 w-4" />
          PDF管理
        </Button>
      </CardContent>
    </Card>
  );
}
