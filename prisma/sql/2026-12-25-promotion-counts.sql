-- Daily totals of visits, free plans and sign-ups for each promotion. Holds nothing about a person.
-- Only adds a new table; nothing existing changes.
-- Same result as: npx prisma db push
CREATE TABLE "PromotionCount" (
    "day" DATE NOT NULL,
    "source" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PromotionCount_pkey" PRIMARY KEY ("day","source","event")
);
