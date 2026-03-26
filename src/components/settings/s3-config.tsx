"use client";

import { useState, useEffect } from "react";
import { Eye, EyeOff, HardDrive } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConnectionTestButton } from "./connection-test-button";

interface S3ConfigData {
  endpoint: string;
  bucket_name: string;
  region: string;
  access_key_id: string;
  has_secret_key?: boolean;
  path_prefix: string;
}

interface S3ConfigProps {
  initialData: S3ConfigData | null;
  onSave: (data: {
    endpoint: string;
    bucket_name: string;
    region: string;
    access_key_id: string;
    secret_access_key: string;
    path_prefix?: string;
  }) => void;
  isSaving?: boolean;
}

export function S3Config({ initialData, onSave, isSaving = false }: S3ConfigProps) {
  const [endpoint, setEndpoint] = useState("");
  const [bucketName, setBucketName] = useState("");
  const [region, setRegion] = useState("ap-northeast-1");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [pathPrefix, setPathPrefix] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    if (initialData) {
      setEndpoint(initialData.endpoint || "");
      setBucketName(initialData.bucket_name || "");
      setRegion(initialData.region || "ap-northeast-1");
      setAccessKeyId(initialData.access_key_id || "");
      setPathPrefix(initialData.path_prefix || "");
    }
  }, [initialData]);

  const handleSave = () => {
    onSave({
      endpoint,
      bucket_name: bucketName,
      region,
      access_key_id: accessKeyId,
      secret_access_key: secretAccessKey,
      path_prefix: pathPrefix || undefined,
    });
  };

  const handleTestConnection = async (): Promise<boolean> => {
    try {
      const res = await fetch("/api/settings/s3/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint,
          bucket_name: bucketName,
          region,
          access_key_id: accessKeyId,
          secret_access_key: secretAccessKey,
        }),
      });
      if (!res.ok) return false;
      const json = await res.json();
      return json.data?.success === true;
    } catch {
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            <CardTitle className="text-base">S3ストレージ接続</CardTitle>
          </div>
          <CardDescription>
            S3互換ストレージ（AWS S3、MinIO、Cloudflare R2等）の接続設定
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="s3-endpoint">エンドポイントURL</Label>
            <Input
              id="s3-endpoint"
              type="url"
              placeholder="https://s3.ap-northeast-1.amazonaws.com"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="s3-bucket">バケット名</Label>
              <Input
                id="s3-bucket"
                placeholder="my-bucket"
                value={bucketName}
                onChange={(e) => setBucketName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="s3-region">リージョン</Label>
              <Input
                id="s3-region"
                placeholder="ap-northeast-1"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="s3-access-key">アクセスキーID</Label>
            <Input
              id="s3-access-key"
              placeholder="AKIAIOSFODNN7EXAMPLE"
              value={accessKeyId}
              onChange={(e) => setAccessKeyId(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="s3-secret-key">シークレットアクセスキー</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="s3-secret-key"
                  type={showSecret ? "text" : "password"}
                  placeholder={
                    initialData?.has_secret_key && !secretAccessKey
                      ? "設定済み（変更する場合は入力）"
                      : "シークレットキーを入力"
                  }
                  value={secretAccessKey}
                  onChange={(e) => setSecretAccessKey(e.target.value)}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-9 w-9"
                  onClick={() => setShowSecret(!showSecret)}
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <ConnectionTestButton onTest={handleTestConnection} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="s3-prefix">パスプレフィックス（任意）</Label>
            <Input
              id="s3-prefix"
              placeholder="exports/"
              value={pathPrefix}
              onChange={(e) => setPathPrefix(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              アップロード先のディレクトリパス。未設定の場合はバケット直下に保存されます。
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? "保存中..." : "設定を保存"}
        </Button>
      </div>
    </div>
  );
}
