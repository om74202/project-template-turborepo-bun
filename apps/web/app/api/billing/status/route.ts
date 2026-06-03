import { NextResponse } from "next/server";
import { getBillingStatus } from "../../../../lib/billing/service";
import { requireCurrentUser } from "../../../../lib/billing/session";

export const GET = async () => {
  const user = await requireCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getBillingStatus(user.id);
  return NextResponse.json(status);
};
