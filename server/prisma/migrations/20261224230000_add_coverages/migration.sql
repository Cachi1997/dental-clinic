-- CreateTable
CREATE TABLE "coverages" (
    "insurance_plan_id" INTEGER NOT NULL,
    "procedure_id" INTEGER NOT NULL,
    "coverage_percentage" DECIMAL(5,2),
    "coverage_amount" DECIMAL(12,2),

    CONSTRAINT "coverages_pkey" PRIMARY KEY ("insurance_plan_id","procedure_id")
);

-- AddCheckConstraint
ALTER TABLE "coverages" ADD CONSTRAINT "coverages_single_value_check" CHECK (num_nonnulls("coverage_percentage", "coverage_amount") = 1);
ALTER TABLE "coverages" ADD CONSTRAINT "coverages_percentage_check" CHECK ("coverage_percentage" BETWEEN 0 AND 100);
ALTER TABLE "coverages" ADD CONSTRAINT "coverages_amount_check" CHECK ("coverage_amount" > 0);

-- CreateIndex
CREATE INDEX "coverages_procedure_id_idx" ON "coverages"("procedure_id");

-- AddForeignKey
ALTER TABLE "coverages" ADD CONSTRAINT "coverages_insurance_plan_id_fkey" FOREIGN KEY ("insurance_plan_id") REFERENCES "insurance_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coverages" ADD CONSTRAINT "coverages_procedure_id_fkey" FOREIGN KEY ("procedure_id") REFERENCES "procedures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
