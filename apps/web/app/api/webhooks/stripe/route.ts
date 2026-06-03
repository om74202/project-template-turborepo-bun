import { NextResponse } from "next/server";
import { handleStripeWebhook } from "../../../../lib/billing/service";

export const POST = async (req: Request) => {
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing Stripe signature" }, { status: 400 });
  }

  const rawBody = await req.text();

  try {
    const eventType = await handleStripeWebhook(rawBody, signature);
    return NextResponse.json({ received: true, eventType });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Stripe webhook failed",
      },
      { status: 400 },
    );
  }
};
