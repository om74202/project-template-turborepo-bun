CREATE TYPE "StorageProvider" AS ENUM ('LOCAL', 'S3');
CREATE TYPE "FileAssetKind" AS ENUM ('AVATAR', 'DOCUMENT');
CREATE TYPE "FileAssetStatus" AS ENUM ('PENDING', 'READY', 'DELETED');

CREATE TABLE "FileAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "provider" "StorageProvider" NOT NULL,
    "kind" "FileAssetKind" NOT NULL,
    "status" "FileAssetStatus" NOT NULL DEFAULT 'PENDING',
    "bucket" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "checksum" TEXT,
    "uploadedAt" TIMESTAMP(3),
    "attachedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FileAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FileAsset_objectKey_key" ON "FileAsset"("objectKey");
CREATE INDEX "FileAsset_ownerId_kind_idx" ON "FileAsset"("ownerId", "kind");
CREATE INDEX "FileAsset_ownerId_status_idx" ON "FileAsset"("ownerId", "status");

ALTER TABLE "FileAsset" ADD CONSTRAINT "FileAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
