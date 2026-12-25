-- CreateEnum
CREATE TYPE "dentition" AS ENUM ('PERMANENT', 'PRIMARY');

-- CreateTable
CREATE TABLE "teeth" (
    "code" INTEGER NOT NULL,
    "dentition" "dentition" NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "teeth_pkey" PRIMARY KEY ("code")
);

-- The FDI codes. This catalogue never changes.
INSERT INTO "teeth" ("code", "dentition", "name") VALUES
  (11, 'PERMANENT', 'Incisivo central superior derecho'),
  (12, 'PERMANENT', 'Incisivo lateral superior derecho'),
  (13, 'PERMANENT', 'Canino superior derecho'),
  (14, 'PERMANENT', 'Primer premolar superior derecho'),
  (15, 'PERMANENT', 'Segundo premolar superior derecho'),
  (16, 'PERMANENT', 'Primer molar superior derecho'),
  (17, 'PERMANENT', 'Segundo molar superior derecho'),
  (18, 'PERMANENT', 'Tercer molar superior derecho'),
  (21, 'PERMANENT', 'Incisivo central superior izquierdo'),
  (22, 'PERMANENT', 'Incisivo lateral superior izquierdo'),
  (23, 'PERMANENT', 'Canino superior izquierdo'),
  (24, 'PERMANENT', 'Primer premolar superior izquierdo'),
  (25, 'PERMANENT', 'Segundo premolar superior izquierdo'),
  (26, 'PERMANENT', 'Primer molar superior izquierdo'),
  (27, 'PERMANENT', 'Segundo molar superior izquierdo'),
  (28, 'PERMANENT', 'Tercer molar superior izquierdo'),
  (31, 'PERMANENT', 'Incisivo central inferior izquierdo'),
  (32, 'PERMANENT', 'Incisivo lateral inferior izquierdo'),
  (33, 'PERMANENT', 'Canino inferior izquierdo'),
  (34, 'PERMANENT', 'Primer premolar inferior izquierdo'),
  (35, 'PERMANENT', 'Segundo premolar inferior izquierdo'),
  (36, 'PERMANENT', 'Primer molar inferior izquierdo'),
  (37, 'PERMANENT', 'Segundo molar inferior izquierdo'),
  (38, 'PERMANENT', 'Tercer molar inferior izquierdo'),
  (41, 'PERMANENT', 'Incisivo central inferior derecho'),
  (42, 'PERMANENT', 'Incisivo lateral inferior derecho'),
  (43, 'PERMANENT', 'Canino inferior derecho'),
  (44, 'PERMANENT', 'Primer premolar inferior derecho'),
  (45, 'PERMANENT', 'Segundo premolar inferior derecho'),
  (46, 'PERMANENT', 'Primer molar inferior derecho'),
  (47, 'PERMANENT', 'Segundo molar inferior derecho'),
  (48, 'PERMANENT', 'Tercer molar inferior derecho'),
  (51, 'PRIMARY', 'Incisivo central superior derecho'),
  (52, 'PRIMARY', 'Incisivo lateral superior derecho'),
  (53, 'PRIMARY', 'Canino superior derecho'),
  (54, 'PRIMARY', 'Primer molar superior derecho'),
  (55, 'PRIMARY', 'Segundo molar superior derecho'),
  (61, 'PRIMARY', 'Incisivo central superior izquierdo'),
  (62, 'PRIMARY', 'Incisivo lateral superior izquierdo'),
  (63, 'PRIMARY', 'Canino superior izquierdo'),
  (64, 'PRIMARY', 'Primer molar superior izquierdo'),
  (65, 'PRIMARY', 'Segundo molar superior izquierdo'),
  (71, 'PRIMARY', 'Incisivo central inferior izquierdo'),
  (72, 'PRIMARY', 'Incisivo lateral inferior izquierdo'),
  (73, 'PRIMARY', 'Canino inferior izquierdo'),
  (74, 'PRIMARY', 'Primer molar inferior izquierdo'),
  (75, 'PRIMARY', 'Segundo molar inferior izquierdo'),
  (81, 'PRIMARY', 'Incisivo central inferior derecho'),
  (82, 'PRIMARY', 'Incisivo lateral inferior derecho'),
  (83, 'PRIMARY', 'Canino inferior derecho'),
  (84, 'PRIMARY', 'Primer molar inferior derecho'),
  (85, 'PRIMARY', 'Segundo molar inferior derecho');

-- CreateTable
CREATE TABLE "clinical_notes" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "practitioner_id" INTEGER NOT NULL,
    "treatment_plan_item_id" INTEGER,
    "tooth_code" INTEGER,
    "description" TEXT NOT NULL,
    "instructions" TEXT,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "corrects_id" INTEGER,
    "correction_reason" TEXT,

    CONSTRAINT "clinical_notes_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_correction_check" CHECK (("corrects_id" IS NULL) = ("correction_reason" IS NULL));

-- CreateIndex
CREATE UNIQUE INDEX "clinical_notes_corrects_id_key" ON "clinical_notes"("corrects_id");

-- CreateIndex
CREATE INDEX "clinical_notes_patient_id_idx" ON "clinical_notes"("patient_id");

-- CreateIndex
CREATE INDEX "clinical_notes_treatment_plan_item_id_idx" ON "clinical_notes"("treatment_plan_item_id");

-- AddForeignKey
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_treatment_plan_item_id_fkey" FOREIGN KEY ("treatment_plan_item_id") REFERENCES "treatment_plan_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_tooth_code_fkey" FOREIGN KEY ("tooth_code") REFERENCES "teeth"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinical_notes" ADD CONSTRAINT "clinical_notes_corrects_id_fkey" FOREIGN KEY ("corrects_id") REFERENCES "clinical_notes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A clinical note is a legal document: it is corrected with another note, never
-- changed. The database rejects it even if the code has a mistake.
CREATE FUNCTION "reject_clinical_note_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'clinical notes cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "clinical_notes_no_change" BEFORE UPDATE OR DELETE ON "clinical_notes"
  FOR EACH ROW EXECUTE FUNCTION "reject_clinical_note_change"();
