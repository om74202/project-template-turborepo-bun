-- CreateEnum
CREATE TYPE "LastLogin" AS ENUM ('GOOGLE', 'GITHUB', 'MOBILE', 'EMAIL', 'FACEBOOK', 'TWITTER', 'LINKEDIN');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastLogin" "LastLogin",
ADD COLUMN     "password" TEXT,
ADD COLUMN     "phoneNumber" TEXT,
ALTER COLUMN "email" DROP NOT NULL;
