import { NextResponse } from "next/server";
import { requestOtpSchema } from "@repo/zod";
import { redis } from "../../../lib/redis";
import { getIpAddress } from "../../../lib/get-ip";
const OTP_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;
const IP_LIMIT_TTL_SECONDS = 60 * 60;
const IP_MAX_REQUESTS = 10;


export const POST= async (req:Request){
    const body=await req.json()
    const parsed=requestOtpSchema.safeParse(body)
    if(!parsed.success){
        return NextResponse.json({error:parsed.error}, {status:400})
    }
}