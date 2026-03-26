"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PresetSelector } from "@/components/schemas/preset-selector";
import type { PresetTemplate } from "@/lib/presets/templates";

interface CreateSchemaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { name: string; description: string }) => void;
  onSubmitPreset?: (data: {
    preset_id: string;
    name?: string;
    description?: string;
  }) => void;
  isSubmitting?: boolean;
  /** 編集モード時の初期値 */
  defaultValues?: { name: string; description: string };
  mode?: "create" | "edit";
}

export function CreateSchemaDialog({
  open,
  onOpenChange,
  onSubmit,
  onSubmitPreset,
  isSubmitting = false,
  defaultValues,
  mode = "create",
}: CreateSchemaDialogProps) {
  const [name, setName] = useState(defaultValues?.name ?? "");
  const [description, setDescription] = useState(
    defaultValues?.description ?? ""
  );
  const [tab, setTab] = useState<string>("manual");
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [presetName, setPresetName] = useState("");

  const { data: presets = [], isLoading: isLoadingPresets } = useQuery<
    PresetTemplate[]
  >({
    queryKey: ["presets"],
    queryFn: async () => {
      const res = await fetch("/api/schemas/presets");
      if (!res.ok) return [];
      const json = await res.json();
      return json.data;
    },
    enabled: open && mode === "create",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), description: description.trim() });
  };

  const handlePresetSubmit = () => {
    if (!selectedPresetId || !onSubmitPreset) return;
    onSubmitPreset({
      preset_id: selectedPresetId,
      name: presetName.trim() || undefined,
      description: undefined,
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setName(defaultValues?.name ?? "");
      setDescription(defaultValues?.description ?? "");
      setTab("manual");
      setSelectedPresetId(null);
      setPresetName("");
    }
    onOpenChange(newOpen);
  };

  // Edit mode: no tabs, just the form
  if (mode === "edit") {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[425px]">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>スキーマを編集</DialogTitle>
              <DialogDescription>
                スキーマの情報を更新します。
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="schema-name">スキーマ名</Label>
                <Input
                  id="schema-name"
                  placeholder="請求書スキーマ"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="schema-description">説明</Label>
                <Textarea
                  id="schema-description"
                  placeholder="請求書から企業名、金額、日付などを抽出するスキーマ"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                キャンセル
              </Button>
              <Button type="submit" disabled={!name.trim() || isSubmitting}>
                {isSubmitting ? "保存中..." : "更新"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  // Create mode: tabs for manual + preset
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>スキーマを作成</DialogTitle>
          <DialogDescription>
            手動で作成するか、プリセットから選択して作成できます。
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="manual">手動作成</TabsTrigger>
            <TabsTrigger value="preset">プリセットから作成</TabsTrigger>
          </TabsList>

          <TabsContent value="manual">
            <form onSubmit={handleSubmit}>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="schema-name-manual">スキーマ名</Label>
                  <Input
                    id="schema-name-manual"
                    placeholder="請求書スキーマ"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="schema-description-manual">説明</Label>
                  <Textarea
                    id="schema-description-manual"
                    placeholder="請求書から企業名、金額、日付などを抽出するスキーマ"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                >
                  キャンセル
                </Button>
                <Button type="submit" disabled={!name.trim() || isSubmitting}>
                  {isSubmitting ? "作成中..." : "作成"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>

          <TabsContent value="preset">
            <div className="space-y-4 py-4">
              <PresetSelector
                presets={presets}
                selectedId={selectedPresetId}
                onSelect={setSelectedPresetId}
                isLoading={isLoadingPresets}
              />

              {selectedPresetId && (
                <div className="grid gap-2">
                  <Label htmlFor="preset-name">
                    スキーマ名（変更する場合）
                  </Label>
                  <Input
                    id="preset-name"
                    placeholder={
                      presets.find((p) => p.id === selectedPresetId)?.name ?? ""
                    }
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                  />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                キャンセル
              </Button>
              <Button
                type="button"
                disabled={!selectedPresetId || isSubmitting}
                onClick={handlePresetSubmit}
              >
                {isSubmitting ? "作成中..." : "プリセットから作成"}
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
