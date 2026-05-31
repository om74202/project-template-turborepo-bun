import { NextResponse } from "next/server";
import argon2 from "argon2";
import { prisma } from "@repo/db";
import { resetPasswordSchema } from "@repo/zod";
import {
  clearVerifiedReset,
  getVerifiedResetToken,
} from "../../../../lib/otp-store";
import { normalizeIdentifier } from "../../../../lib/auth-identifier";

export const POST = async (req: Request) => {
  const body = await req.json();
  const parsed = resetPasswordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const identifier = normalizeIdentifier(parsed.data.identifier);
  const savedToken = await getVerifiedResetToken(identifier);

  if (!savedToken || savedToken !== parsed.data.token) {
    return NextResponse.json(
      { error: "Verification session expired. Please verify OTP again." },
      { status: 401 },
    );
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { phoneNumber: identifier }],
    },
  });

  if (!user || !user.password) {
    return NextResponse.json(
      { error: "Password reset is not available for this account." },
      { status: 400 },
    );
  }

  const isSameAsOld = await argon2.verify(user.password, parsed.data.password);
  if (isSameAsOld) {
    return NextResponse.json(
      { error: "New password cannot be the same as your current password." },
      { status: 400 },
    );
  }

  const passwordHash = await argon2.hash(parsed.data.password);

  await prisma.user.update({
    where: { id: user.id },
    data: { password: passwordHash },
  });

  await clearVerifiedReset(identifier);

  return NextResponse.json({
    success: true,
    message: "Password reset successful. You can now log in.",
  });
};
