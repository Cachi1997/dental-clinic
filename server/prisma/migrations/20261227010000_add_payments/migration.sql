-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('CASH', 'TRANSFER', 'DEBIT_CARD', 'CREDIT_CARD', 'DIGITAL_WALLET');

-- CreateTable
CREATE TABLE "payments" (
    "id" SERIAL NOT NULL,
    "treatment_plan_id" INTEGER NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "payment_method" NOT NULL,
    "paid_on" DATE NOT NULL,
    "voided_on" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK ("amount" > 0);

-- CreateIndex
CREATE INDEX "payments_treatment_plan_id_idx" ON "payments"("treatment_plan_id");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_treatment_plan_id_fkey" FOREIGN KEY ("treatment_plan_id") REFERENCES "treatment_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
