-- CreateEnum
CREATE TYPE "tooth_condition" AS ENUM ('NATURAL', 'CROWN', 'IMPLANT', 'IMPLANT_CROWN', 'MISSING');

-- CreateEnum
CREATE TYPE "surface_condition" AS ENUM ('HEALTHY', 'CARIES', 'FILLED');

-- CreateTable
CREATE TABLE "tooth_records" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "practitioner_id" INTEGER NOT NULL,
    "tooth_code" INTEGER NOT NULL,
    "condition" "tooth_condition" NOT NULL,
    "buccal" "surface_condition" NOT NULL,
    "lingual" "surface_condition" NOT NULL,
    "mesial" "surface_condition" NOT NULL,
    "distal" "surface_condition" NOT NULL,
    "occlusal" "surface_condition" NOT NULL,
    "notes" TEXT,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tooth_records_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint
-- A crown, an implant or an empty place has no surfaces to look at.
ALTER TABLE "tooth_records" ADD CONSTRAINT "tooth_records_surfaces_check" CHECK (
  "condition" = 'NATURAL'
  OR ('HEALTHY' = ALL (ARRAY["buccal", "lingual", "mesial", "distal", "occlusal"]))
);

-- CreateIndex
CREATE INDEX "tooth_records_patient_id_idx" ON "tooth_records"("patient_id");

-- AddForeignKey
ALTER TABLE "tooth_records" ADD CONSTRAINT "tooth_records_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tooth_records" ADD CONSTRAINT "tooth_records_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tooth_records" ADD CONSTRAINT "tooth_records_tooth_code_fkey" FOREIGN KEY ("tooth_code") REFERENCES "teeth"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Like a clinical note, it is never changed: when something changes, or was
-- wrong, the tooth gets another record.
CREATE FUNCTION "reject_tooth_record_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'tooth records cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "tooth_records_no_change" BEFORE UPDATE OR DELETE ON "tooth_records"
  FOR EACH ROW EXECUTE FUNCTION "reject_tooth_record_change"();
