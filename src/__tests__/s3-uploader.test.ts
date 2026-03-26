import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createS3Client,
  testS3Connection,
  uploadToS3,
  generateS3Key,
} from "@/lib/storage/s3-client";
import type { S3Config } from "@/lib/validators/s3-config";

const mockSend = vi.fn();
const mockS3ClientConstructor = vi.fn();

vi.mock("@aws-sdk/client-s3", () => {
  return {
    S3Client: class MockS3Client {
      constructor(...args: unknown[]) {
        mockS3ClientConstructor(...args);
      }
      send = mockSend;
    },
    PutObjectCommand: class MockPutObjectCommand {
      constructor(public input: unknown) {}
    },
    HeadBucketCommand: class MockHeadBucketCommand {
      constructor(public input: unknown) {}
    },
  };
});

const baseConfig: S3Config = {
  endpoint: "https://s3.ap-northeast-1.amazonaws.com",
  bucket_name: "vlm-exports",
  region: "ap-northeast-1",
  access_key_id: "AKIAIOSFODNN7EXAMPLE",
  secret_access_key: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
};

beforeEach(() => {
  mockSend.mockReset();
  mockS3ClientConstructor.mockReset();
});

describe("S3 upload flow", () => {
  it("uploads CSV content to S3 with correct content type", async () => {
    mockSend.mockResolvedValueOnce({});

    const csvContent = "field1,field2\nvalue1,value2\n";
    const result = await uploadToS3({
      config: baseConfig,
      key: "export_20240115.csv",
      body: Buffer.from(csvContent),
      contentType: "text/csv",
    });

    expect(result.success).toBe(true);
    expect(result.key).toBe("export_20240115.csv");
  });

  it("generates unique keys for different schemas", () => {
    const key1 = generateS3Key("請求書");
    const key2 = generateS3Key("納品書");
    expect(key1).not.toBe(key2);
  });

  it("handles upload of large buffer data", async () => {
    mockSend.mockResolvedValueOnce({});

    const largeContent = Buffer.alloc(1024 * 1024, "x"); // 1MB
    const result = await uploadToS3({
      config: baseConfig,
      key: "large_export.csv",
      body: largeContent,
      contentType: "text/csv",
    });

    expect(result.success).toBe(true);
  });

  it("handles connection test before upload flow", async () => {
    // First test connection
    mockSend.mockResolvedValueOnce({});
    const connResult = await testS3Connection(baseConfig);
    expect(connResult.success).toBe(true);

    // Then upload
    mockSend.mockResolvedValueOnce({});
    const uploadResult = await uploadToS3({
      config: baseConfig,
      key: "test.csv",
      body: Buffer.from("data"),
      contentType: "text/csv",
    });
    expect(uploadResult.success).toBe(true);
  });

  it("preserves path prefix with trailing slash normalization", async () => {
    mockSend.mockResolvedValueOnce({});

    const configWithPrefix: S3Config = {
      ...baseConfig,
      path_prefix: "exports///",
    };

    const result = await uploadToS3({
      config: configWithPrefix,
      key: "file.csv",
      body: Buffer.from("data"),
      contentType: "text/csv",
    });

    expect(result.key).toBe("exports/file.csv");
  });

  it("handles network errors gracefully", async () => {
    mockSend.mockRejectedValueOnce(new Error("NetworkingError: connect ECONNREFUSED"));

    const result = await uploadToS3({
      config: baseConfig,
      key: "file.csv",
      body: Buffer.from("data"),
      contentType: "text/csv",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("ECONNREFUSED");
  });

  it("handles access denied errors", async () => {
    mockSend.mockRejectedValueOnce(new Error("Access Denied"));

    const result = await uploadToS3({
      config: baseConfig,
      key: "file.csv",
      body: Buffer.from("data"),
      contentType: "text/csv",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Access Denied");
  });

  it("creates client with forcePathStyle for S3-compatible services", () => {
    const minioConfig: S3Config = {
      ...baseConfig,
      endpoint: "https://minio.internal:9000",
    };

    createS3Client(minioConfig);

    expect(mockS3ClientConstructor).toHaveBeenCalledWith(
      expect.objectContaining({
        forcePathStyle: true,
        endpoint: "https://minio.internal:9000",
      })
    );
  });

  it("handles S3-compatible service connection test failure", async () => {
    mockSend.mockRejectedValueOnce(new Error("Bucket does not exist"));

    const result = await testS3Connection({
      ...baseConfig,
      bucket_name: "nonexistent-bucket",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Bucket does not exist");
  });
});

describe("generateS3Key edge cases", () => {
  it("handles special characters in schema names", () => {
    const key = generateS3Key("テスト/スキーマ@2024");
    expect(key).not.toContain("/");
    expect(key).not.toContain("@");
    expect(key).toMatch(/\.csv$/);
  });

  it("generates keys with date component", () => {
    const key = generateS3Key("invoice");
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    expect(key).toContain(dateStr);
  });
});
