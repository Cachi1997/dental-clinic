-- CreateEnum
CREATE TYPE "treatment_plan_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateTable
CREATE TABLE "treatment_plans" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "practitioner_id" INTEGER NOT NULL,
    "status" "treatment_plan_status" NOT NULL DEFAULT 'PENDING',
    "created_on" DATE NOT NULL,
    "approved_on" DATE,
    "rejected_on" DATE,
    "completed_on" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "treatment_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment_plan_items" (
    "id" SERIAL NOT NULL,
    "treatment_plan_id" INTEGER NOT NULL,
    "procedure_id" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "coverage_percentage" DECIMAL(5,2),
    "coverage_amount" DECIMAL(12,2),
    "performed_on" DATE,

    CONSTRAINT "treatment_plan_items_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_status_date_check" CHECK (
  CASE "status"
    WHEN 'APPROVED' THEN "approved_on" IS NOT NULL
    WHEN 'REJECTED' THEN "rejected_on" IS NOT NULL
    WHEN 'COMPLETED' THEN "completed_on" IS NOT NULL
    ELSE TRUE
  END
);
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_price_check" CHECK ("unit_price" >= 0);
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_single_value_check" CHECK (num_nonnulls("coverage_percentage", "coverage_amount") <= 1);
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_percentage_check" CHECK ("coverage_percentage" BETWEEN 0 AND 100);
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_amount_check" CHECK ("coverage_amount" > 0);

-- CreateIndex
CREATE INDEX "treatment_plans_patient_id_idx" ON "treatment_plans"("patient_id");

-- CreateIndex
CREATE INDEX "treatment_plan_items_treatment_plan_id_idx" ON "treatment_plan_items"("treatment_plan_id");

-- CreateIndex
CREATE INDEX "treatment_plan_items_procedure_id_idx" ON "treatment_plan_items"("procedure_id");

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plans" ADD CONSTRAINT "treatment_plans_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_treatment_plan_id_fkey" FOREIGN KEY ("treatment_plan_id") REFERENCES "treatment_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_plan_items" ADD CONSTRAINT "treatment_plan_items_procedure_id_fkey" FOREIGN KEY ("procedure_id") REFERENCES "procedures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
