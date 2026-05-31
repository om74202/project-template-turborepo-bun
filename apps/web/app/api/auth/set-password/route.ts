import { NextResponse } from "next/server";
import argon2 from "argon2";
import { prisma } from "@repo/db";
import { setPasswordSchema } from "@repo/zod";
import { clearVerifiedSignup, getVerifiedSignupToken } from "../../../../lib/otp-store";
import { getIdentifierType, normalizeIdentifier } from "../../../../lib/auth-identifier";

export const POST = async (req: Request) => {
  const body = await req.json();
  const parsed = setPasswordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const identifier = normalizeIdentifier(parsed.data.identifier);
  const identifierType = getIdentifierType(identifier);

  const savedToken = await getVerifiedSignupToken(identifier);
  if (!savedToken || savedToken !== parsed.data.token) {
    return NextResponse.json(
      { error: "Verification session expired. Please verify OTP again." },
      { status: 401 },
    );
  }

  const passwordHash = await argon2.hash(parsed.data.password);

  const whereClause =
    identifierType === "email"
      ? { email: identifier }
      : { phoneNumber: identifier };

  const existing = await prisma.user.findFirst({ where: whereClause });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        password: passwordHash,
        emailVerified:
          identifierType === "email" ? new Date() : existing.emailVerified,
        phoneVerified:
          identifierType === "phone" ? new Date() : existing.phoneVerified,
        lastLogin: identifierType === "email" ? "EMAIL" : "MOBILE",
      },
    });
  } else {
    await prisma.user.create({
      data: {
        email: identifierType === "email" ? identifier : null,
        phoneNumber: identifierType === "phone" ? identifier : null,
        password: passwordHash,
        emailVerified: identifierType === "email" ? new Date() : null,
        phoneVerified: identifierType === "phone" ? new Date() : null,
        lastLogin: identifierType === "email" ? "EMAIL" : "MOBILE",
      },
    });
  }

  await clearVerifiedSignup(identifier);

  return NextResponse.json({
    success: true,
    message: "Password set successfully. You can now log in.",
  });
};
