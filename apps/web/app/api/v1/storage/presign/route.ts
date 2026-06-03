import { createUploadIntentSchema } from "@repo/zod";
import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler, parseJsonBody } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { createUploadIntent } from "@/lib/storage/service";

export const POST = withApiHandler(async (req) => {
  const user = await requireApiUser();
  const body = await parseJsonBody(req, createUploadIntentSchema);
  const result = await createUploadIntent(user, body);

  return apiSuccess({
    file: result.file,
    upload: result.upload,
  }, 201);
});
