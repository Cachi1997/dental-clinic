-- CreateTable
CREATE TABLE "insurer_payments" (
    "id" SERIAL NOT NULL,
    "insurer_id" INTEGER NOT NULL,
    "paid_on" DATE NOT NULL,
    "reference" TEXT,
    "voided_on" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "insurer_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insurer_payment_items" (
    "insurer_payment_id" INTEGER NOT NULL,
    "treatment_plan_item_id" INTEGER NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "is_final" BOOLEAN NOT NULL,

    CONSTRAINT "insurer_payment_items_pkey" PRIMARY KEY ("insurer_payment_id", "treatment_plan_item_id"),
    -- An insurer can reject an item, which is paying nothing for it.
    CONSTRAINT "insurer_payment_items_amount_check" CHECK ("amount" >= 0)
);

-- CreateIndex
CREATE INDEX "insurer_payments_insurer_id_idx" ON "insurer_payments"("insurer_id");

-- CreateIndex
CREATE INDEX "insurer_payment_items_treatment_plan_item_id_idx" ON "insurer_payment_items"("treatment_plan_item_id");

-- AddForeignKey
ALTER TABLE "insurer_payments" ADD CONSTRAINT "insurer_payments_insurer_id_fkey" FOREIGN KEY ("insurer_id") REFERENCES "insurers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insurer_payment_items" ADD CONSTRAINT "insurer_payment_items_insurer_payment_id_fkey" FOREIGN KEY ("insurer_payment_id") REFERENCES "insurer_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insurer_payment_items" ADD CONSTRAINT "insurer_payment_items_treatment_plan_item_id_fkey" FOREIGN KEY ("treatment_plan_item_id") REFERENCES "treatment_plan_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "insurer_payments_audit" AFTER INSERT OR UPDATE OR DELETE ON "insurer_payments"
  FOR EACH ROW EXECUTE FUNCTION "audit_change"('id');

CREATE TRIGGER "insurer_payment_items_audit" AFTER INSERT OR UPDATE OR DELETE ON "insurer_payment_items"
  FOR EACH ROW EXECUTE FUNCTION "audit_change"('insurer_payment_id');
