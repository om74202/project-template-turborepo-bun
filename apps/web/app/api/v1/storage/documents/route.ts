import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { listDocuments } from "@/lib/storage/service";

export const GET = withApiHandler(async () => {
  const user = await requireApiUser();
  const documents = await listDocuments(user.id);

  return apiSuccess({ documents });
});
