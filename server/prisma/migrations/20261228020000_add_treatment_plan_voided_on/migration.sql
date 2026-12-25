-- AlterTable
ALTER TABLE "treatment_plans" ADD COLUMN "voided_on" DATE;

-- AddCheckConstraint
ALTER TABLE "treatment_plans" DROP CONSTRAINT "treatment_plans_status_date_check";
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_status_date_check" CHECK (
  CASE "status"
    WHEN 'APPROVED' THEN "approved_on" IS NOT NULL
    WHEN 'REJECTED' THEN "rejected_on" IS NOT NULL
    WHEN 'COMPLETED' THEN "completed_on" IS NOT NULL
    WHEN 'VOIDED' THEN "voided_on" IS NOT NULL
    ELSE TRUE
  END
);
