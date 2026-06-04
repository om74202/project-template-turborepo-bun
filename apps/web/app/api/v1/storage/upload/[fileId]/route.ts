import { prisma } from "@repo/db";
import { ApiError } from "@/lib/api/errors";
import { withApiHandler } from "@/lib/api/handler";
import { apiSuccess } from "@/lib/api/response";
import { getStorageMaxFileSizeBytes } from "@/lib/storage/env";
import { writeLocalUploadedFile } from "@/lib/storage/provider";
import { verifyStorageToken } from "@/lib/storage/signer";

type FileAssetLookup = {
  id: string;
  objectKey: string;
};

export const PUT = withApiHandler(async (req, context) => {
  const params = await context.params;
  const fileId = params?.fileId;

  if (!fileId) {
    throw new ApiError(400, "MISSING_FILE_ID", "File id is required");
  }

  const url = new URL(req.url);
  const expires = Number(url.searchParams.get("expires"));
  const signature = url.searchParams.get("signature");

  if (!signature || Number.isNaN(expires)) {
    throw new ApiError(
      401,
      "INVALID_UPLOAD_SIGNATURE",
      "Upload signature is missing or invalid",
    );
  }

  if (!verifyStorageToken("upload", fileId, expires, signature)) {
    throw new ApiError(
      401,
      "INVALID_UPLOAD_SIGNATURE",
      "Upload signature is not valid",
    );
  }

  const file = await (
    prisma as unknown as { fileAsset: { findUnique(args: { where: { id: string } }): Promise<FileAssetLookup | null> } }
  ).fileAsset.findUnique({ where: { id: fileId } });

  if (!file) {
    throw new ApiError(404, "FILE_NOT_FOUND", "Upload target does not exist");
  }

  const bytes = new Uint8Array(await req.arrayBuffer());

  if (bytes.byteLength > getStorageMaxFileSizeBytes()) {
    throw new ApiError(
      400,
      "FILE_TOO_LARGE",
      "Uploaded file exceeds the configured limit",
    );
  }

  await writeLocalUploadedFile(file.objectKey, bytes);

  return apiSuccess({ uploaded: true });
});
