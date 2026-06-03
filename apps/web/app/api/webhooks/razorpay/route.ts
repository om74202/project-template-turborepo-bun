import { NextResponse } from "next/server";
import { handleRazorpayWebhook } from "../../../../lib/billing/service";

export const POST = async (req: Request) => {
  const signature = req.headers.get("x-razorpay-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Razorpay signature" }, { status: 400 });
  }

  const rawBody = await req.text();

  try {
    const eventType = await handleRazorpayWebhook(rawBody, signature);
    return NextResponse.json({ received: true, eventType });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Razorpay webhook failed",
      },
      { status: 400 },
    );
  }
};
