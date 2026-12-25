-- Table for blog articles. Only adds a new table and one type; nothing existing changes.
-- Same result as: npx prisma db push
-- CreateEnum
CREATE TYPE "ArticleStatus" AS ENUM ('IDEA', 'DRAFT', 'PUBLISHED', 'REMOVED');

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "status" "ArticleStatus" NOT NULL DEFAULT 'IDEA',
    "keyword" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT,
    "slug" TEXT,
    "imageId" TEXT,
    "imageAlt" TEXT,
    "pictures" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "writtenAt" TIMESTAMP(3),
    "publishAt" TIMESTAMP(3),
    "site" TEXT,
    "url" TEXT,
    "externalId" INTEGER,
    "externalImageId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Article_organizationId_status_idx" ON "Article"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Article_organizationId_slug_key" ON "Article"("organizationId", "slug");

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

