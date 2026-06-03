import crypto from "node:crypto";
import { getStorageSigningSecret } from "./env";

function createSignature(input: string) {
  return crypto
    .createHmac("sha256", getStorageSigningSecret())
    .update(input)
    .digest("hex");
}

export function signStorageToken(action: string, fileId: string, expiresAt: number) {
  return createSignature(`${action}:${fileId}:${expiresAt}`);
}

export function verifyStorageToken(
  action: string,
  fileId: string,
  expiresAt: number,
  signature: string,
) {
  if (Date.now() > expiresAt) {
    return false;
  }

  const expected = signStorageToken(action, fileId, expiresAt);
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}
