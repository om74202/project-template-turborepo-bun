import { redis } from "./redis";

export type OtpRecord = {
  tokenHash: string;
  attempts: number;
  expiresAt: number;
};

const OTP_PREFIX = "auth:otp";
const OTP_COOLDOWN_PREFIX = "auth:otp:cooldown";
const VERIFIED_SIGNUP_PREFIX = "auth:signup:verified";
const VERIFIED_RESET_PREFIX = "auth:reset:verified";

export function otpKey(identifier: string) {
  return `${OTP_PREFIX}:${identifier}`;
}

export function cooldownKey(identifier: string) {
  return `${OTP_COOLDOWN_PREFIX}:${identifier}`;
}

export function verifiedSignupKey(identifier: string) {
  return `${VERIFIED_SIGNUP_PREFIX}:${identifier}`;
}

export function verifiedResetKey(identifier: string) {
  return `${VERIFIED_RESET_PREFIX}:${identifier}`;
}

export async function saveOtpRecord(
  identifier: string,
  payload: OtpRecord,
  ttlSeconds: number,
) {
  await redis.set(otpKey(identifier), JSON.stringify(payload), "EX", ttlSeconds);
}

export async function getOtpRecord(identifier: string) {
  const raw = await redis.get(otpKey(identifier));
  if (!raw) return null;

  try {
    return JSON.parse(raw) as OtpRecord;
  } catch {
    return null;
  }
}

export async function markOtpCooldown(identifier: string, ttlSeconds: number) {
  await redis.set(cooldownKey(identifier), "1", "EX", ttlSeconds);
}

export async function hasOtpCooldown(identifier: string) {
  const value = await redis.get(cooldownKey(identifier));
  return Boolean(value);
}

export async function saveVerifiedSignup(
  identifier: string,
  token: string,
  ttlSeconds: number,
) {
  await redis.set(verifiedSignupKey(identifier), token, "EX", ttlSeconds);
}

export async function getVerifiedSignupToken(identifier: string) {
  return redis.get(verifiedSignupKey(identifier));
}

export async function clearVerifiedSignup(identifier: string) {
  await redis.del(verifiedSignupKey(identifier));
}

export async function saveVerifiedReset(
  identifier: string,
  token: string,
  ttlSeconds: number,
) {
  await redis.set(verifiedResetKey(identifier), token, "EX", ttlSeconds);
}

export async function getVerifiedResetToken(identifier: string) {
  return redis.get(verifiedResetKey(identifier));
}

export async function clearVerifiedReset(identifier: string) {
  await redis.del(verifiedResetKey(identifier));
}

export async function clearOtpState(identifier: string) {
  await redis.del(otpKey(identifier), cooldownKey(identifier));
}
