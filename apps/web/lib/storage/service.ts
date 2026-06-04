import path from "node:path";
import { prisma } from "@repo/db";
import type { User } from "@repo/db";
import type { AttachAvatarType, CreateUploadIntentType } from "@repo/zod";
import { ApiError } from "../api/errors";
import {
  getStorageBaseUrl,
  getStorageDriver,
  getStorageMaxFileSizeBytes,
} from "./env";
import {
  assertStoredObjectExists,
  createUploadTarget,
  getDownloadTarget,
  getStorageBucketName,
} from "./provider";

type FileAssetRecord = {
  id: string;
  ownerId: string;
  provider: string;
  kind: "AVATAR" | "DOCUMENT";
  status: "PENDING" | "READY" | "DELETED";
  bucket: string;
  objectKey: string;
  fileName: string;
  contentType: string;
  size: number;
  checksum: string | null;
  uploadedAt: Date | null;
  attachedAt: Date | null;
  metadata: unknown;
  createdAt: Date;
  updatedAt: Date;
};

type FileAssetDelegate = {
  create(args: { data: Record<string, unknown> }): Promise<FileAssetRecord>;
  findFirst(args: { where: Record<string, unknown> }): Promise<FileAssetRecord | null>;
  findMany(args: {
    where: Record<string, unknown>;
    orderBy?: Record<string, "asc" | "desc">;
  }): Promise<FileAssetRecord[]>;
  findUnique(args: { where: { id: string } }): Promise<FileAssetRecord | null>;
  update(args: {
    where: { id: string };
    data: Record<string, unknown>;
  }): Promise<FileAssetRecord>;
};

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
}

function getAssetKind(kind: CreateUploadIntentType["kind"]) {
  return kind === "avatar" ? "AVATAR" : "DOCUMENT";
}

function createObjectKey(
  userId: string,
  kind: "AVATAR" | "DOCUMENT",
  fileName: string,
) {
  const extension = path.extname(fileName);
  const baseName = sanitizeFileName(path.basename(fileName, extension));
  const stamp = Date.now();
  const folder = kind === "AVATAR" ? "avatars" : "documents";
  return `${userId}/${folder}/${stamp}-${baseName}${extension}`;
}

function getStorageProviderEnum() {
  return getStorageDriver() === "s3" ? "S3" : "LOCAL";
}

function fileAssetDelegate(): FileAssetDelegate {
  return (prisma as unknown as { fileAsset: FileAssetDelegate }).fileAsset;
}

export async function createUploadIntent(user: User, input: CreateUploadIntentType) {
  if (input.size > getStorageMaxFileSizeBytes()) {
    throw new ApiError(
      400,
      "FILE_TOO_LARGE",
      "File exceeds configured upload limit",
    );
  }

  const kind = getAssetKind(input.kind);
  const objectKey = createObjectKey(user.id, kind, input.fileName);

  const file = await fileAssetDelegate().create({
    data: {
      ownerId: user.id,
      provider: getStorageProviderEnum(),
      kind,
      status: "PENDING",
      bucket: getStorageBucketName(),
      objectKey,
      fileName: input.fileName,
      contentType: input.contentType,
      size: input.size,
      checksum: input.checksum,
      metadata: {
        origin: "api-v1-storage",
      },
    },
  });

  const upload = await createUploadTarget({
    fileId: file.id,
    objectKey,
    contentType: input.contentType,
    checksum: input.checksum,
  });

  return {
    file,
    upload,
  };
}

export async function completeUpload(userId: string, fileId: string) {
  const file = await fileAssetDelegate().findFirst({
    where: {
      id: fileId,
      ownerId: userId,
      status: "PENDING",
    },
  });

  if (!file) {
    throw new ApiError(
      404,
      "FILE_NOT_FOUND",
      "Pending file upload was not found",
    );
  }

  try {
    await assertStoredObjectExists(file.bucket, file.objectKey);
  } catch {
    throw new ApiError(
      400,
      "FILE_NOT_UPLOADED",
      "Upload is not available in storage yet",
    );
  }

  return fileAssetDelegate().update({
    where: { id: file.id },
    data: {
      status: "READY",
      uploadedAt: new Date(),
    },
  });
}

async function getOwnedReadyFile(userId: string, fileId: string) {
  const file = await fileAssetDelegate().findFirst({
    where: {
      id: fileId,
      ownerId: userId,
      status: "READY",
    },
  });

  if (!file) {
    throw new ApiError(404, "FILE_NOT_FOUND", "Requested file was not found");
  }

  return file;
}

export async function attachAvatar(userId: string, input: AttachAvatarType) {
  const file = await getOwnedReadyFile(userId, input.fileId);

  if (file.kind !== "AVATAR") {
    throw new ApiError(
      400,
      "INVALID_FILE_KIND",
      "Selected file is not an avatar asset",
    );
  }

  const imageUrl = `${getStorageBaseUrl()}/api/v1/storage/files/${file.id}/content`;

  await prisma.user.update({
    where: { id: userId },
    data: {
      image: imageUrl,
    },
  });

  return fileAssetDelegate().update({
    where: { id: file.id },
    data: {
      attachedAt: new Date(),
    },
  });
}

export async function listDocuments(userId: string) {
  return fileAssetDelegate().findMany({
    where: {
      ownerId: userId,
      kind: "DOCUMENT",
      status: "READY",
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function getOwnedFile(userId: string, fileId: string) {
  const file = await fileAssetDelegate().findFirst({
    where: {
      id: fileId,
      ownerId: userId,
      status: "READY",
    },
  });

  if (!file) {
    throw new ApiError(404, "FILE_NOT_FOUND", "Requested file was not found");
  }

  return file;
}

export async function createDownloadUrl(userId: string, fileId: string) {
  const file = await getOwnedFile(userId, fileId);
  const target = await getDownloadTarget(file.id, file.bucket, file.objectKey);

  return {
    file,
    downloadUrl: target.url,
    expiresAt: new Date(target.expiresAt).toISOString(),
  };
}
