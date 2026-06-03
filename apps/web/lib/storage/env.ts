import path from "node:path";

export type StorageDriver = "local" | "s3";

function getRequiredEnv(name: string, value: string | undefined) {
  if (!value) {
    throw new Error(`${name} is required for storage`);
  }

  return value;
}

function getPositiveInteger(name: string, fallback: number) {
  const raw = process.env[name];

  if (!raw) return fallback;

  const parsed = Number.parseInt(raw, 10);

  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error(`${name} must be a positive integer`);
  }

  return parsed;
}

export function getStorageDriver(): StorageDriver {
  return process.env.STORAGE_DRIVER === "s3" ? "s3" : "local";
}

export function getStorageBaseUrl() {
  return process.env.STORAGE_BASE_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";
}

export function getStorageSigningSecret() {
  return process.env.STORAGE_SIGNING_SECRET ?? process.env.AUTH_SECRET ?? "dev-storage-secret";
}

export function getStorageUploadUrlTtlSeconds() {
  return getPositiveInteger("STORAGE_UPLOAD_URL_TTL_SECONDS", 900);
}

export function getStorageDownloadUrlTtlSeconds() {
  return getPositiveInteger("STORAGE_DOWNLOAD_URL_TTL_SECONDS", 900);
}

export function getStorageMaxFileSizeBytes() {
  return getPositiveInteger("STORAGE_MAX_FILE_SIZE_BYTES", 25 * 1024 * 1024);
}

export function getLocalStorageConfig() {
  return {
    baseDir:
      process.env.STORAGE_LOCAL_DIR ??
      path.join(process.cwd(), ".uploads"),
    bucket: process.env.STORAGE_LOCAL_BUCKET ?? "local-app-storage",
  };
}

export function getS3StorageConfig() {
  return {
    bucket: getRequiredEnv("STORAGE_S3_BUCKET", process.env.STORAGE_S3_BUCKET),
    region: process.env.STORAGE_S3_REGION ?? "auto",
    endpoint: process.env.STORAGE_S3_ENDPOINT,
    accessKeyId: getRequiredEnv(
      "STORAGE_S3_ACCESS_KEY_ID",
      process.env.STORAGE_S3_ACCESS_KEY_ID,
    ),
    secretAccessKey: getRequiredEnv(
      "STORAGE_S3_SECRET_ACCESS_KEY",
      process.env.STORAGE_S3_SECRET_ACCESS_KEY,
    ),
    forcePathStyle: process.env.STORAGE_S3_FORCE_PATH_STYLE === "true",
  };
}
