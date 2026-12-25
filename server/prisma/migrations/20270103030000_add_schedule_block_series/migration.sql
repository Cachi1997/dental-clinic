-- AlterTable
ALTER TABLE "schedule_blocks" ADD COLUMN     "series_id" UUID;

-- CreateIndex
CREATE INDEX "schedule_blocks_series_id_idx" ON "schedule_blocks"("series_id");
