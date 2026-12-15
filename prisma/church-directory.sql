-- Apply once before deploying the new server. Existing sermons stay unassigned.
BEGIN;
ALTER TABLE "sermons" ADD COLUMN IF NOT EXISTS "church" TEXT;
CREATE TABLE IF NOT EXISTS "Church" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "key" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "preachers" TEXT[] DEFAULT ARRAY[]::TEXT[],
 "preferred" TEXT,
 "isDefault" BOOLEAN NOT NULL DEFAULT false,
 PRIMARY KEY ("userId","key")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Church_one_default" ON "Church" ("userId") WHERE "isDefault";
ALTER TABLE "Church" ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS "SermonReflection" (
 "sermonId" TEXT PRIMARY KEY REFERENCES "sermons"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "text" TEXT NOT NULL,
 "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
);
ALTER TABLE "SermonReflection" ENABLE ROW LEVEL SECURITY;
COMMIT;
