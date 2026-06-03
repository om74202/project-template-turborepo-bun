import { ApiError } from "@/lib/api/errors";
import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { createDownloadUrl } from "@/lib/storage/service";

export const GET = withApiHandler(async (_req, context) => {
  const user = await requireApiUser();
  const params = await context.params;
  const fileId = params?.fileId;

  if (!fileId) {
    throw new ApiError(400, "MISSING_FILE_ID", "File id is required");
  }

  const result = await createDownloadUrl(user.id, fileId);
  return apiSuccess(result);
});
