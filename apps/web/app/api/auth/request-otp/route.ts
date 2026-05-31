import { NextResponse } from "next/server";
import { requestOtpSchema } from "@repo/zod";
import { getIpAddress } from "../../../../lib/get-ip";
import { generateOtp, hashOtp } from "../../../../lib/otp";
import { redis } from "../../../../lib/redis";
import {
  hasOtpCooldown,
  markOtpCooldown,
  saveOtpRecord,
} from "../../../../lib/otp-store";
import { sendOtpToIdentifier } from "../../../../lib/otp-delivery";
import { normalizeIdentifier } from "../../../../lib/auth-identifier";

const OTP_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;
const IP_LIMIT_TTL_SECONDS = 60 * 60;
const IP_MAX_REQUESTS = 10;

export const POST = async (req: Request) => {
  const body = await req.json();
  const parsed = requestOtpSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const identifier = normalizeIdentifier(parsed.data.identifier);
  const ip = await getIpAddress();
  const ipKey = `auth:otp:ip:${ip}`;

  const ipCount = await redis.incr(ipKey);
  if (ipCount === 1) {
    await redis.expire(ipKey, IP_LIMIT_TTL_SECONDS);
  }

  if (ipCount > IP_MAX_REQUESTS) {
    return NextResponse.json(
      { error: "Too many OTP requests. Please try later." },
      { status: 429 },
    );
  }

  const cooldown = await hasOtpCooldown(identifier);
  if (cooldown) {
    return NextResponse.json(
      { error: "Please wait before requesting another OTP." },
      { status: 429 },
    );
  }

  const otp = generateOtp();
  const tokenHash = await hashOtp(otp);

  await saveOtpRecord(
    identifier,
    {
      tokenHash,
      attempts: 0,
      expiresAt: Date.now() + OTP_TTL_SECONDS * 1000,
    },
    OTP_TTL_SECONDS,
  );
  await markOtpCooldown(identifier, RESEND_COOLDOWN_SECONDS);

  const delivery = await sendOtpToIdentifier(identifier, otp);

  return NextResponse.json({
    success: true,
    message: "OTP sent successfully",
    channel: delivery.channel,
    ...(process.env.NODE_ENV !== "production" ? { devOtp: otp } : {}),
  });
};
