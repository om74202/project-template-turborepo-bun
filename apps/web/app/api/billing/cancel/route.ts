import { NextResponse } from "next/server";
import { cancelSubscriptionSchema } from "@repo/zod";
import { cancelUserSubscription } from "../../../../lib/billing/service";
import { requireCurrentUser } from "../../../../lib/billing/session";

export const POST = async (req: Request) => {
  const user = await requireCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = cancelSubscriptionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const subscription = await cancelUserSubscription(
      user.id,
      parsed.data.subscriptionId,
    );

    return NextResponse.json({
      success: true,
      subscription,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to cancel subscription",
      },
      { status: 400 },
    );
  }
};
