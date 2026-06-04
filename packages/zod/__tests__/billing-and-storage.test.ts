import { describe, expect, it } from "vitest";
import {
  createCheckoutSchema,
  createUploadIntentSchema,
} from "../index";

describe("billing schema", () => {
  it("accepts supported billing plans", () => {
    const parsed = createCheckoutSchema.safeParse({
      plan: "yearly",
      provider: "stripe",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects unsupported billing plans", () => {
    const parsed = createCheckoutSchema.safeParse({
      plan: "weekly",
      provider: "stripe",
    });

    expect(parsed.success).toBe(false);
  });
});

describe("storage schema", () => {
  it("accepts a valid upload intent payload", () => {
    const parsed = createUploadIntentSchema.safeParse({
      fileName: "avatar.png",
      contentType: "image/png",
      size: 1024,
      kind: "avatar",
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects oversized uploads", () => {
    const parsed = createUploadIntentSchema.safeParse({
      fileName: "archive.zip",
      contentType: "application/zip",
      size: 30 * 1024 * 1024,
      kind: "document",
    });

    expect(parsed.success).toBe(false);
  });
});
