-- CreateTable
CREATE TABLE "appointment_procedures" (
    "appointment_id" INTEGER NOT NULL,
    "procedure_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "appointment_procedures_pkey" PRIMARY KEY ("appointment_id","procedure_id")
);

-- AddCheckConstraint
ALTER TABLE "appointment_procedures" ADD CONSTRAINT "appointment_procedures_quantity_check" CHECK ("quantity" > 0);

-- CreateIndex
CREATE INDEX "appointment_procedures_procedure_id_idx" ON "appointment_procedures"("procedure_id");

-- AddForeignKey
ALTER TABLE "appointment_procedures" ADD CONSTRAINT "appointment_procedures_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_procedures" ADD CONSTRAINT "appointment_procedures_procedure_id_fkey" FOREIGN KEY ("procedure_id") REFERENCES "procedures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
