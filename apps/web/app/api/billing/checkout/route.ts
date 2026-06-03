import { NextResponse } from "next/server";
import { createCheckoutSchema } from "@repo/zod";
import { createBillingCheckout } from "../../../../lib/billing/service";
import { requireCurrentUser } from "../../../../lib/billing/session";

export const POST = async (req: Request) => {
  const user = await requireCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createCheckoutSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const checkout = await createBillingCheckout(
    user,
    parsed.data.plan,
    parsed.data.provider,
  );

  return NextResponse.json(checkout);
};
