import { beforeEach, describe, expect, it, vi } from "vitest";
import { signStorageToken, verifyStorageToken } from "../storage/signer";

describe("storage signer", () => {
  beforeEach(() => {
    process.env.STORAGE_SIGNING_SECRET = "test-storage-secret";
    vi.useRealTimers();
  });

  it("accepts a valid token before expiration", () => {
    const expiresAt = Date.now() + 60_000;
    const signature = signStorageToken("download", "file_123", expiresAt);

    expect(verifyStorageToken("download", "file_123", expiresAt, signature)).toBe(true);
  });

  it("rejects tokens with mismatched file id", () => {
    const expiresAt = Date.now() + 60_000;
    const signature = signStorageToken("download", "file_123", expiresAt);

    expect(verifyStorageToken("download", "file_999", expiresAt, signature)).toBe(false);
  });

  it("rejects expired tokens", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-04T00:00:00.000Z"));

    const expiresAt = Date.now() + 1_000;
    const signature = signStorageToken("upload", "file_123", expiresAt);

    vi.setSystemTime(new Date("2026-06-04T00:00:02.000Z"));

    expect(verifyStorageToken("upload", "file_123", expiresAt, signature)).toBe(false);
  });
});
