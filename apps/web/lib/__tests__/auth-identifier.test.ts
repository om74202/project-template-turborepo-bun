import { describe, expect, it } from "vitest";
import {
  getIdentifierType,
  normalizeIdentifier,
} from "../auth-identifier";

describe("auth identifier helpers", () => {
  it("normalizes emails by trimming and lowercasing", () => {
    expect(normalizeIdentifier("  User@Example.COM ")).toBe("user@example.com");
  });

  it("normalizes phone numbers by removing whitespace only", () => {
    expect(normalizeIdentifier(" +91 98765 43210 ")).toBe("+919876543210");
  });

  it("detects email identifiers", () => {
    expect(getIdentifierType("hello@example.com")).toBe("email");
  });

  it("detects phone identifiers", () => {
    expect(getIdentifierType("+919876543210")).toBe("phone");
  });
});
