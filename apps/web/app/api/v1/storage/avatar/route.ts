import { attachAvatarSchema } from "@repo/zod";
import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler, parseJsonBody } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { attachAvatar } from "@/lib/storage/service";

export const POST = withApiHandler(async (req) => {
  const user = await requireApiUser();
  const body = await parseJsonBody(req, attachAvatarSchema);
  const file = await attachAvatar(user.id, body);

  return apiSuccess({ file });
});
