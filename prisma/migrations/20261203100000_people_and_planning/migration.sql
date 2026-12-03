-- Kişi bazlı görünüm: ekip üyeleri, atama/kontrol, planlanan gün, toplantı,
-- renk ve işaret. Tamamı ekleme niteliğinde (mevcut veriyi değiştirmez).

-- CreateEnum
CREATE TYPE "TaskKind" AS ENUM ('TASK', 'MEETING');

-- CreateTable
CREATE TABLE "members" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#6b7280',
    "isBot" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_name_key" ON "members"("name");

-- AlterTable
ALTER TABLE "tasks" ALTER COLUMN "boardId" DROP NOT NULL;
ALTER TABLE "tasks" ADD COLUMN "kind" "TaskKind" NOT NULL DEFAULT 'TASK';
ALTER TABLE "tasks" ADD COLUMN "plannedAt" TIMESTAMP(3);
ALTER TABLE "tasks" ADD COLUMN "plannedAllDay" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "tasks" ADD COLUMN "color" TEXT;
ALTER TABLE "tasks" ADD COLUMN "flagged" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "tasks" ADD COLUMN "assigneeId" TEXT;
ALTER TABLE "tasks" ADD COLUMN "reviewerId" TEXT;
ALTER TABLE "tasks" ADD COLUMN "createdById" TEXT;

ALTER TABLE "comments" ADD COLUMN "authorId" TEXT;

-- CreateIndex
CREATE INDEX "tasks_assigneeId_idx" ON "tasks"("assigneeId");
CREATE INDEX "tasks_reviewerId_idx" ON "tasks"("reviewerId");
CREATE INDEX "tasks_plannedAt_idx" ON "tasks"("plannedAt");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "comments" ADD CONSTRAINT "comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed: başlangıç ekibi + Claude.
INSERT INTO "members" ("id", "name", "color", "isBot") VALUES
  ('m_gaye',   'Gaye',   '#ef3350', false),
  ('m_hakan',  'Hakan',  '#2563eb', false),
  ('m_canan',  'Canan',  '#16a34a', false),
  ('m_claude', 'Claude', '#d97706', true)
ON CONFLICT ("name") DO NOTHING;

-- Mevcut görevler (marka panolarındakiler) Gaye'nin ekranında görünsün;
-- Claude'un eklediği görevlerin oluşturanı Claude olsun.
UPDATE "tasks" SET "assigneeId" = 'm_gaye' WHERE "assigneeId" IS NULL;
UPDATE "tasks" SET "createdById" = 'm_claude' WHERE "createdById" IS NULL AND "source" = 'AI';
