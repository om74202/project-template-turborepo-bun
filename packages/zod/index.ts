import { z } from "zod";

export const phoneNumberSchema = z
  .string()
  .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number");

export const emailSchema = z.string().email("Invalid email address");

export const identifierSchema = z.union([emailSchema, phoneNumberSchema]);

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long");

export const otpSchema = z.string().regex(/^[0-9]{6}$/, "OTP must be 6 digits");

export const userSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters long")
    .max(100, "Name must be less than 100 characters long"),
  email: emailSchema.optional(),
  password: passwordSchema.optional(),
  phoneNumber: phoneNumberSchema.optional(),
});

export const requestOtpSchema = z.object({
  identifier: identifierSchema,
});

export const verifyOtpSchema = z.object({
  identifier: identifierSchema,
  otp: otpSchema,
});

export const setPasswordSchema = z.object({
  identifier: identifierSchema,
  token: z.string().min(16, "Invalid verification token"),
  password: passwordSchema,
});

export const resetPasswordSchema = setPasswordSchema;

export const credentialsLoginSchema = z.object({
  identifier: identifierSchema,
  password: passwordSchema,
});

export const billingPlanSchema = z.enum(["monthly", "yearly", "lifetime"]);

export const paymentProviderSchema = z.enum(["stripe", "razorpay"]);

export const createCheckoutSchema = z.object({
  plan: billingPlanSchema,
  provider: paymentProviderSchema.optional(),
});

export const cancelSubscriptionSchema = z.object({
  subscriptionId: z.string().min(1, "Subscription id is required"),
});

export const fileAssetKindSchema = z.enum(["avatar", "document"]);

export const createUploadIntentSchema = z.object({
  fileName: z.string().min(1, "File name is required").max(255),
  contentType: z.string().min(1, "Content type is required").max(255),
  size: z.number().int().positive().max(25 * 1024 * 1024),
  kind: fileAssetKindSchema,
  checksum: z.string().max(255).optional(),
});

export const completeUploadSchema = z.object({
  fileId: z.string().min(1, "File id is required"),
});

export const attachAvatarSchema = z.object({
  fileId: z.string().min(1, "File id is required"),
});

export type UserType = z.infer<typeof userSchema>;
export type IdentifierType = z.infer<typeof identifierSchema>;
export type RequestOtpType = z.infer<typeof requestOtpSchema>;
export type VerifyOtpType = z.infer<typeof verifyOtpSchema>;
export type SetPasswordType = z.infer<typeof setPasswordSchema>;
export type ResetPasswordType = z.infer<typeof resetPasswordSchema>;
export type CredentialsLoginType = z.infer<typeof credentialsLoginSchema>;
export type BillingPlanType = z.infer<typeof billingPlanSchema>;
export type PaymentProviderType = z.infer<typeof paymentProviderSchema>;
export type CreateCheckoutType = z.infer<typeof createCheckoutSchema>;
export type CancelSubscriptionType = z.infer<typeof cancelSubscriptionSchema>;
export type FileAssetKindType = z.infer<typeof fileAssetKindSchema>;
export type CreateUploadIntentType = z.infer<typeof createUploadIntentSchema>;
export type CompleteUploadType = z.infer<typeof completeUploadSchema>;
export type AttachAvatarType = z.infer<typeof attachAvatarSchema>;
