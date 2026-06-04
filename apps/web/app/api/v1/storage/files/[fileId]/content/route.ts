import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { requireApiUser } from "@/lib/api/auth";
import { withApiHandler } from "@/lib/api/handler";
import { getStorageDriver } from "@/lib/storage/env";
import { readLocalFile } from "@/lib/storage/provider";
import { verifyStorageToken } from "@/lib/storage/signer";
import { createDownloadUrl, getOwnedFile } from "@/lib/storage/service";

type OwnedFileLookup = {
  id: string;
  ownerId: string;
  kind: "AVATAR" | "DOCUMENT";
  fileName: string;
  contentType: string;
  objectKey: string;
};

export const GET = withApiHandler(async (req, context) => {
  const params = await context.params;
  const fileId = params?.fileId;

  if (!fileId) {
    throw new ApiError(400, "MISSING_FILE_ID", "File id is required");
  }

  const url = new URL(req.url);
  const expiresParam = url.searchParams.get("expires");
  const signature = url.searchParams.get("signature");

  let userId: string | null = null;

  if (expiresParam && signature) {
    const expires = Number(expiresParam);

    if (
      !Number.isNaN(expires) &&
      verifyStorageToken("download", fileId, expires, signature)
    ) {
      const file = await getOwnedFileById(fileId);
      userId = file.ownerId;
    }
  }

  if (!userId) {
    const user = await requireApiUser();
    userId = user.id;
  }

  const file = await getOwnedFile(userId, fileId);

  if (getStorageDriver() === "s3") {
    const result = await createDownloadUrl(userId, fileId);
    redirect(result.downloadUrl);
  }

  const buffer = await readLocalFile(file.objectKey);

  return new Response(buffer, {
    status: 200,
    headers: {
      "content-type": file.contentType,
      "content-disposition": `${file.kind === "DOCUMENT" ? "attachment" : "inline"}; filename="${file.fileName}"`,
      "cache-control": "private, max-age=300",
    },
  });
});

async function getOwnedFileById(fileId: string) {
  const { prisma } = await import("@repo/db");

  const file = await (
    prisma as unknown as { fileAsset: { findUnique(args: { where: { id: string } }): Promise<OwnedFileLookup | null> } }
  ).fileAsset.findUnique({ where: { id: fileId } });

  if (!file) {
    throw new ApiError(404, "FILE_NOT_FOUND", "Requested file was not found");
  }

  return file;
}
