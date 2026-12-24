-- Remembers which tools a workspace added to its short menu.
-- Only adds a column to PlannerAccount; nothing existing changes.
-- Same result as: npx prisma db push
ALTER TABLE "PlannerAccount" ADD COLUMN "tools" TEXT[] DEFAULT ARRAY[]::TEXT[];
