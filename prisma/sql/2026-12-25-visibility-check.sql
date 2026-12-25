-- The table for website, ChatGPT and Google Maps checks.
-- Only adds one new table and two types; nothing existing changes.
-- Same result as: npx prisma db push
-- CreateEnum
CREATE TYPE "VisibilityCheckKind" AS ENUM ('WEBSITE', 'AI', 'MAPS', 'PLACE');

-- CreateEnum
CREATE TYPE "VisibilityCheckStatus" AS ENUM ('RUNNING', 'DONE', 'FAILED');

-- CreateTable
CREATE TABLE "VisibilityCheck" (
    "id" TEXT NOT NULL,
    "kind" "VisibilityCheckKind" NOT NULL,
    "status" "VisibilityCheckStatus" NOT NULL DEFAULT 'RUNNING',
    "target" TEXT NOT NULL,
    "result" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "VisibilityCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VisibilityCheck_organizationId_kind_createdAt_idx" ON "VisibilityCheck"("organizationId", "kind", "createdAt");

-- CreateIndex
CREATE INDEX "VisibilityCheck_kind_createdAt_idx" ON "VisibilityCheck"("kind", "createdAt");

-- AddForeignKey
ALTER TABLE "VisibilityCheck" ADD CONSTRAINT "VisibilityCheck_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

