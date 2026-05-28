import crypto from "node:crypto";
import argon2 from "argon2";

export function generateOtp() {
  return crypto.randomInt(100000, 999999).toString();
}

export async function hashOtp(otp: string) {
  return argon2.hash(otp);
}

export async function verifyOtpHash(hash: string, otp: string) {
  return argon2.verify(hash, otp);
}
