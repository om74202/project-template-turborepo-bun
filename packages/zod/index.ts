import {z} from "zod"

export const userSchema=z.object({
    name:z.string().min(2,"Name must be at least 2 characters long").max(100,"Name must be less than 100 characters long"),
    email:z.string().email("Invalid email address").optional(),
    password:z.string().min(6,"Password must be at least 6 characters long").max(100,"Password must be less than 100 characters long").optional(),
    phoneNumber:z.string().optional(),
})

export const identifierSchema = z.union([
  z.string().email(),
  z.string().regex(/^\+?[0-9]{10,15}$/, "Invalid phone number"),
]);

export const requestOtpSchema = z.object({
  identifier: identifierSchema,
});

export const verifyOtpSchema = z.object({
  identifier: identifierSchema,
  otp: z.string().regex(/^[0-9]{6}$/, "OTP must be 6 digits"),
});

export const setPasswordSchema = z.object({
  identifier: identifierSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long"),
});


export const phoneNumberSchema=z.string().min(10,"Phone number must be at least 10 digits long").max(15,"Phone number must be less than 15 digits long")
export type UserType=z.infer<typeof userSchema>
export type IdentifierType=z.infer<typeof identifierSchema>
export type RequestOtpType=z.infer<typeof requestOtpSchema>
export type VerifyOtpType=z.infer<typeof verifyOtpSchema>
export type SetPasswordType=z.infer<typeof setPasswordSchema>