-- CreateEnum
CREATE TYPE "appointment_status" AS ENUM ('SCHEDULED', 'ATTENDED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_OFFICE', 'NO_SHOW');

-- CreateTable
CREATE TABLE "appointments" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "practitioner_id" INTEGER NOT NULL,
    "chair_id" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "status" "appointment_status" NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "appointments_patient_id_idx" ON "appointments"("patient_id");

-- CreateIndex
CREATE INDEX "appointments_starts_at_idx" ON "appointments"("starts_at");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_chair_id_fkey" FOREIGN KEY ("chair_id") REFERENCES "chairs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddCheckConstraint: an appointment ends after it starts
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_ends_after_start_check" CHECK ("ends_at" > "starts_at");

-- btree_gist lets a GiST index compare an integer with "=", next to the "&&"
-- (overlaps) of the time ranges.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- AddExcludeConstraint: appointments that are not cancelled cannot overlap in
-- the same chair or for the same practitioner. tstzrange includes the start and
-- not the end, so one can start exactly when the previous one ends.
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_chair_overlap_excl"
  EXCLUDE USING gist ("chair_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&)
  WHERE ("status" NOT IN ('CANCELLED_BY_PATIENT', 'CANCELLED_BY_OFFICE'));

ALTER TABLE "appointments" ADD CONSTRAINT "appointments_practitioner_overlap_excl"
  EXCLUDE USING gist ("practitioner_id" WITH =, tstzrange("starts_at", "ends_at") WITH &&)
  WHERE ("status" NOT IN ('CANCELLED_BY_PATIENT', 'CANCELLED_BY_OFFICE'));
