import { completeUploadSchema } from "@repo/zod";
import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler, parseJsonBody } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { completeUpload } from "@/lib/storage/service";

export const POST = withApiHandler(async (req) => {
  const user = await requireApiUser();
  const body = await parseJsonBody(req, completeUploadSchema);
  const file = await completeUpload(user.id, body.fileId);

  return apiSuccess({ file });
});
