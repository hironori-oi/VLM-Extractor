import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateS3Key } from "@/lib/storage/s3-client";

const mockSend = vi.fn();
const mockS3ClientConstructor = vi.fn();

// Mock @aws-sdk/client-s3 with proper class constructors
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

beforeEach(() => {
  mockSend.mockReset();
  mockS3ClientConstructor.mockReset();
});

describe("generateS3Key", () => {
  it("generates a key with schema name and date", () => {
    const key = generateS3Key("請求書スキーマ");
    const datePattern = /\d{8}\.csv$/;
    expect(key).toMatch(datePattern);
    expect(key).toContain("請求書スキーマ");
  });

  it("sanitizes special characters in schema name", () => {
    const key = generateS3Key("test/schema@2024");
    expect(key).not.toContain("/");
    expect(key).not.toContain("@");
    expect(key).toMatch(/\.csv$/);
  });

  it("handles empty schema name", () => {
    const key = generateS3Key("");
    expect(key).toMatch(/\.csv$/);
    expect(key).toMatch(/\d{8}/);
  });

  it("converts to lowercase", () => {
    const key = generateS3Key("TestSchema");
    expect(key).toBe(key.toLowerCase());
  });
});

describe("createS3Client", () => {
  it("creates client with custom endpoint for S3-compatible services", async () => {
    const { createS3Client } = await import("@/lib/storage/s3-client");

    const config = {
      endpoint: "https://minio.example.com",
      bucket_name: "test-bucket",
      region: "us-east-1",
      access_key_id: "test-key",
      secret_access_key: "test-secret",
    };

    createS3Client(config);

    expect(mockS3ClientConstructor).toHaveBeenCalledWith({
      endpoint: "https://minio.example.com",
      region: "us-east-1",
      credentials: {
        accessKeyId: "test-key",
        secretAccessKey: "test-secret",
      },
      forcePathStyle: true,
    });
  });
});

describe("testS3Connection", () => {
  it("returns success when HeadBucket succeeds", async () => {
    mockSend.mockResolvedValueOnce({});

    const { testS3Connection } = await import("@/lib/storage/s3-client");

    const result = await testS3Connection({
      endpoint: "https://s3.example.com",
      bucket_name: "test-bucket",
      region: "ap-northeast-1",
      access_key_id: "key",
      secret_access_key: "secret",
    });

    expect(result.success).toBe(true);
    expect(result.message).toBe("接続成功");
    expect(mockSend).toHaveBeenCalledOnce();
  });

  it("returns failure when HeadBucket throws", async () => {
    mockSend.mockRejectedValueOnce(new Error("Access Denied"));

    const { testS3Connection } = await import("@/lib/storage/s3-client");

    const result = await testS3Connection({
      endpoint: "https://s3.example.com",
      bucket_name: "nonexistent",
      region: "ap-northeast-1",
      access_key_id: "key",
      secret_access_key: "secret",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Access Denied");
  });
});

describe("uploadToS3", () => {
  it("uploads with path prefix when specified", async () => {
    mockSend.mockResolvedValueOnce({});

    const { uploadToS3 } = await import("@/lib/storage/s3-client");

    const result = await uploadToS3({
      config: {
        endpoint: "https://s3.example.com",
        bucket_name: "test-bucket",
        region: "ap-northeast-1",
        access_key_id: "key",
        secret_access_key: "secret",
        path_prefix: "exports/",
      },
      key: "test.csv",
      body: Buffer.from("a,b,c"),
      contentType: "text/csv",
    });

    expect(result.success).toBe(true);
    expect(result.key).toBe("exports/test.csv");
  });

  it("uploads without prefix when not specified", async () => {
    mockSend.mockResolvedValueOnce({});

    const { uploadToS3 } = await import("@/lib/storage/s3-client");

    const result = await uploadToS3({
      config: {
        endpoint: "https://s3.example.com",
        bucket_name: "test-bucket",
        region: "ap-northeast-1",
        access_key_id: "key",
        secret_access_key: "secret",
      },
      key: "test.csv",
      body: Buffer.from("a,b,c"),
      contentType: "text/csv",
    });

    expect(result.success).toBe(true);
    expect(result.key).toBe("test.csv");
  });

  it("returns failure on upload error", async () => {
    mockSend.mockRejectedValueOnce(new Error("Upload failed"));

    const { uploadToS3 } = await import("@/lib/storage/s3-client");

    const result = await uploadToS3({
      config: {
        endpoint: "https://s3.example.com",
        bucket_name: "test-bucket",
        region: "ap-northeast-1",
        access_key_id: "key",
        secret_access_key: "secret",
      },
      key: "test.csv",
      body: Buffer.from("data"),
      contentType: "text/csv",
    });

    expect(result.success).toBe(false);
    expect(result.message).toContain("Upload failed");
  });
});
