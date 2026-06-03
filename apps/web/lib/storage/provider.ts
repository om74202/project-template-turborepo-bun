import fs from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  getLocalStorageConfig,
  getS3StorageConfig,
  getStorageBaseUrl,
  getStorageDownloadUrlTtlSeconds,
  getStorageDriver,
  getStorageUploadUrlTtlSeconds,
} from "./env";
import { signStorageToken } from "./signer";

let s3Client: S3Client | undefined;

export function getStorageProviderName() {
  return getStorageDriver() === "s3" ? "S3" : "LOCAL";
}

export function getStorageBucketName() {
  return getStorageDriver() === "s3"
    ? getS3StorageConfig().bucket
    : getLocalStorageConfig().bucket;
}

function getS3Client() {
  if (!s3Client) {
    const config = getS3StorageConfig();
    s3Client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  return s3Client;
}

export async function createUploadTarget(params: {
  fileId: string;
  objectKey: string;
  contentType: string;
  checksum?: string;
}) {
  const driver = getStorageDriver();

  if (driver === "local") {
    const expiresAt = Date.now() + getStorageUploadUrlTtlSeconds() * 1000;
    const signature = signStorageToken("upload", params.fileId, expiresAt);

    return {
      bucket: getLocalStorageConfig().bucket,
      uploadUrl: `${getStorageBaseUrl()}/api/v1/storage/upload/${params.fileId}?expires=${expiresAt}&signature=${signature}`,
      method: "PUT",
      headers: {
        "content-type": params.contentType,
      },
    };
  }

  const config = getS3StorageConfig();
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: params.objectKey,
    ContentType: params.contentType,
    ChecksumSHA256: params.checksum,
  });

  const uploadUrl = await getSignedUrl(getS3Client(), command, {
    expiresIn: getStorageUploadUrlTtlSeconds(),
  });

  return {
    bucket: config.bucket,
    uploadUrl,
    method: "PUT",
    headers: {
      "content-type": params.contentType,
    },
  };
}

export async function assertStoredObjectExists(bucket: string, objectKey: string) {
  if (getStorageDriver() === "local") {
    const filePath = path.join(getLocalStorageConfig().baseDir, objectKey);
    await fs.access(filePath);
    return;
  }

  await getS3Client().send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: objectKey,
    }),
  );
}

export async function getDownloadTarget(fileId: string, bucket: string, objectKey: string) {
  if (getStorageDriver() === "local") {
    const expiresAt = Date.now() + getStorageDownloadUrlTtlSeconds() * 1000;
    const signature = signStorageToken("download", fileId, expiresAt);

    return {
      url: `${getStorageBaseUrl()}/api/v1/storage/files/${fileId}/content?expires=${expiresAt}&signature=${signature}`,
      expiresAt,
    };
  }

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: objectKey,
  });

  const expiresIn = getStorageDownloadUrlTtlSeconds();
  const url = await getSignedUrl(getS3Client(), command, { expiresIn });

  return {
    url,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

export async function writeLocalUploadedFile(objectKey: string, contents: Uint8Array) {
  const filePath = path.join(getLocalStorageConfig().baseDir, objectKey);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, contents);
}

export async function readLocalFile(objectKey: string) {
  const filePath = path.join(getLocalStorageConfig().baseDir, objectKey);
  return fs.readFile(filePath);
}
