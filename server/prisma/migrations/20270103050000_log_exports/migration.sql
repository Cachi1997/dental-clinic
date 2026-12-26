-- AlterTable
ALTER TABLE "audit_logs" ALTER COLUMN "table_name" DROP NOT NULL,
ALTER COLUMN "record_id" DROP NOT NULL;

-- Only an export can have no record: the one with the data of the whole clinic.
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_record_check" CHECK (
  ("table_name" IS NULL) = ("record_id" IS NULL)
  AND ("action" = 'EXPORT' OR "table_name" IS NOT NULL)
);
