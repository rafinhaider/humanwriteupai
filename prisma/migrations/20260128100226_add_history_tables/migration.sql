/*
  Warnings:

  - You are about to drop the column `password_hash_deprecated` on the `User` table. All the data in the column will be lost.
  - Added the required column `inputText` to the `DetectionHistory` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "DetectionHistory" DROP CONSTRAINT "DetectionHistory_userId_fkey";

-- AlterTable: Add inputText column with default value for existing rows
ALTER TABLE "DetectionHistory" ADD COLUMN     "inputText" TEXT;

-- Update existing rows with a placeholder value
UPDATE "DetectionHistory" SET "inputText" = 'Historical record - text not available' WHERE "inputText" IS NULL;

-- Now make it NOT NULL
ALTER TABLE "DetectionHistory" ALTER COLUMN "inputText" SET NOT NULL;

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "password_hash_deprecated";

-- CreateTable
CREATE TABLE "RewriteHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "inputText" TEXT NOT NULL,
    "outputText" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'standard',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RewriteHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RewriteHistory_userId_idx" ON "RewriteHistory"("userId");

-- CreateIndex
CREATE INDEX "RewriteHistory_userId_createdAt_idx" ON "RewriteHistory"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "DetectionHistory_userId_createdAt_idx" ON "DetectionHistory"("userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "DetectionHistory" ADD CONSTRAINT "DetectionHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RewriteHistory" ADD CONSTRAINT "RewriteHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
