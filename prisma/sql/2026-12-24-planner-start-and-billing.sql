-- Tables for free plans made before sign-up, and for planner menus and subscriptions.
-- Only adds new tables and one type; nothing existing changes.
-- Same result as: npx prisma db push
-- CreateEnum
CREATE TYPE "PlannerTrialStatus" AS ENUM ('READ', 'WRITING', 'READY', 'FAILED');

-- CreateTable
CREATE TABLE "PlannerTrial" (
    "id" TEXT NOT NULL,
    "status" "PlannerTrialStatus" NOT NULL DEFAULT 'READ',
    "site" TEXT,
    "visitor" TEXT NOT NULL,
    "details" JSONB,
    "posts" JSONB,
    "ideas" JSONB,
    "logo" BYTEA,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlannerTrial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlannerAccount" (
    "organizationId" TEXT NOT NULL,
    "simpleMenu" BOOLEAN NOT NULL DEFAULT false,
    "stripeCustomerId" TEXT,
    "stripeSubscriptionId" TEXT,
    "subscriptionStatus" TEXT,
    "currentPeriodEnd" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlannerAccount_pkey" PRIMARY KEY ("organizationId")
);

-- CreateIndex
CREATE INDEX "PlannerTrial_createdAt_idx" ON "PlannerTrial"("createdAt");

-- CreateIndex
CREATE INDEX "PlannerTrial_site_createdAt_idx" ON "PlannerTrial"("site", "createdAt");

-- CreateIndex
CREATE INDEX "PlannerTrial_visitor_createdAt_idx" ON "PlannerTrial"("visitor", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlannerAccount_stripeCustomerId_key" ON "PlannerAccount"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "PlannerAccount_stripeSubscriptionId_key" ON "PlannerAccount"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "PlannerAccount" ADD CONSTRAINT "PlannerAccount_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

