import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { verifyOtpSchema } from "@repo/zod";
import { getIpAddress } from "../../../../lib/get-ip";
import { verifyOtpHash } from "../../../../lib/otp";
import { redis } from "../../../../lib/redis";
import {
  clearOtpState,
  getOtpRecord,
  saveOtpRecord,
  saveVerifiedSignup,
} from "../../../../lib/otp-store";
import { normalizeIdentifier } from "../../../../lib/auth-identifier";

const VERIFY_IP_LIMIT_TTL_SECONDS = 60 * 60;
const VERIFY_IP_MAX_REQUESTS = 20;
const MAX_VERIFY_ATTEMPTS = 5;
const VERIFIED_SIGNUP_TTL_SECONDS = 10 * 60;

export const POST = async (req: Request) => {
  const body = await req.json();
  const parsed = verifyOtpSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const identifier = normalizeIdentifier(parsed.data.identifier);
  const ip = await getIpAddress();
  const ipKey = `auth:otp:verify:ip:${ip}`;

  const ipCount = await redis.incr(ipKey);
  if (ipCount === 1) {
    await redis.expire(ipKey, VERIFY_IP_LIMIT_TTL_SECONDS);
  }

  if (ipCount > VERIFY_IP_MAX_REQUESTS) {
    return NextResponse.json(
      { error: "Too many verification attempts. Try again later." },
      { status: 429 },
    );
  }

  const otpRecord = await getOtpRecord(identifier);
  if (!otpRecord) {
    return NextResponse.json(
      { error: "OTP not found or expired. Please request a new OTP." },
      { status: 400 },
    );
  }

  if (Date.now() > otpRecord.expiresAt) {
    await clearOtpState(identifier);
    return NextResponse.json(
      { error: "OTP expired. Please request a new OTP." },
      { status: 400 },
    );
  }

  const isValid = await verifyOtpHash(otpRecord.tokenHash, parsed.data.otp);

  if (!isValid) {
    const attempts = otpRecord.attempts + 1;
    if (attempts >= MAX_VERIFY_ATTEMPTS) {
      await clearOtpState(identifier);
      return NextResponse.json(
        { error: "OTP verification failed too many times. Request a new OTP." },
        { status: 429 },
      );
    }

    const remainingTtl = Math.max(
      1,
      Math.floor((otpRecord.expiresAt - Date.now()) / 1000),
    );

    await saveOtpRecord(
      identifier,
      {
        ...otpRecord,
        attempts,
      },
      remainingTtl,
    );

    return NextResponse.json({ error: "Invalid OTP" }, { status: 400 });
  }

  await clearOtpState(identifier);

  const signupToken = crypto.randomBytes(24).toString("hex");
  await saveVerifiedSignup(identifier, signupToken, VERIFIED_SIGNUP_TTL_SECONDS);

  return NextResponse.json({
    success: true,
    token: signupToken,
    message: "OTP verified. You can now set your password.",
  });
};
