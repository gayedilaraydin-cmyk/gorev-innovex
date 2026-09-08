-- DropIndex
DROP INDEX "tasks_boardId_status_idx";

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "tasks_boardId_status_order_idx" ON "tasks"("boardId", "status", "order");

-- Backfill: mevcut görevlere, önceki varsayılan görüntüleme sırasıyla
-- (oluşturulma tarihine göre en yeni önce) eşleşen bir başlangıç "order"
-- değeri ata — böylece bu migration uygulandığında panolardaki kart
-- sırası aniden değişmez.
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY "boardId", status ORDER BY "createdAt" DESC) - 1 AS rn
  FROM "tasks"
)
UPDATE "tasks"
SET "order" = ranked.rn
FROM ranked
WHERE tasks.id = ranked.id;
