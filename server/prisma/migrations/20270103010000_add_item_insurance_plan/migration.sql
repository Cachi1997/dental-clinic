-- AlterTable
ALTER TABLE "treatment_plan_items" ADD COLUMN "insurance_plan_id" INTEGER;

-- The items that already exist did not keep it: the plan that the patient has
-- today is the closest thing to it.
UPDATE "treatment_plan_items" item
SET "insurance_plan_id" = patient."insurance_plan_id"
FROM "treatment_plans" plan
JOIN "patients" patient ON patient."id" = plan."patient_id"
WHERE plan."id" = item."treatment_plan_id"
  AND num_nonnulls(item."coverage_percentage", item."coverage_amount") > 0;

-- AddCheckConstraint
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_insurance_plan_check" CHECK (
  ("insurance_plan_id" IS NOT NULL) = (num_nonnulls("coverage_percentage", "coverage_amount") > 0)
);

-- CreateIndex
CREATE INDEX "treatment_plan_items_insurance_plan_id_idx" ON "treatment_plan_items"("insurance_plan_id");

-- AddForeignKey
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_insurance_plan_id_fkey" FOREIGN KEY ("insurance_plan_id") REFERENCES "insurance_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
