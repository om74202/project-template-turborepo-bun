export async function sendOtpToIdentifier(identifier: string, otp: string) {
  const channel = identifier.includes("@") ? "email" : "phone";

  if (process.env.NODE_ENV !== "production") {
    console.info(`[OTP:${channel}] ${identifier} -> ${otp}`);
  }

  // Integrate your provider credentials here:
  // - Email: SES/Resend/Nodemailer
  // - SMS: Twilio/MSG91/Fast2SMS
  return { channel };
}
