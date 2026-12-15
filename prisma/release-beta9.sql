-- Selapp Beta 9. Existing Selapp PostgreSQL database only.
-- Review in staging first. Aborts and rolls back if required base tables are absent.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='45s';
SET LOCAL search_path = public, pg_catalog;
DO $$
BEGIN
 IF to_regclass('public."User"') IS NULL OR to_regclass('public.sermons') IS NULL THEN
    RAISE EXCEPTION 'Faltan tablas base de Selapp. Comprueba el destino.';
 END IF;
END $$;

-- church-directory.sql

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

-- mcp-activity.sql

CREATE TABLE IF NOT EXISTS "McpActivity" (
 "id" SERIAL PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "keyId" TEXT,
 "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "action" TEXT NOT NULL,
 "category" TEXT NOT NULL,
 "outcome" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS "McpActivity_userId_id_idx" ON "McpActivity" ("userId","id");
ALTER TABLE "McpActivity" ENABLE ROW LEVEL SECURITY;

-- series-steps.sql

ALTER TABLE "sermons" ADD COLUMN IF NOT EXISTS "series" TEXT;
ALTER TABLE "SermonReflection" ADD COLUMN IF NOT EXISTS "step" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SermonReflection" ADD COLUMN IF NOT EXISTS "due" TEXT;
ALTER TABLE "SermonReflection" ADD COLUMN IF NOT EXISTS "done" BOOLEAN NOT NULL DEFAULT FALSE;

-- Verify required columns before committing. This returns no user data.
SELECT "church","series" FROM "sermons" WHERE false;
SELECT "userId","key","name","preferred","isDefault","preachers" FROM "Church" WHERE false;
SELECT "sermonId","text","tags","step","due","done" FROM "SermonReflection" WHERE false;
SELECT "userId","keyId","occurredAt","action","category","outcome" FROM "McpActivity" WHERE false;
COMMIT;
