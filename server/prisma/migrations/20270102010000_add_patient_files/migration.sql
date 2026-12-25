-- CreateEnum
CREATE TYPE "file_category" AS ENUM ('RADIOGRAPH', 'PHOTO', 'CONSENT', 'OTHER');

-- CreateTable
CREATE TABLE "patient_files" (
    "id" SERIAL NOT NULL,
    "patient_id" INTEGER NOT NULL,
    "practitioner_id" INTEGER NOT NULL,
    "category" "file_category" NOT NULL,
    "taken_on" DATE NOT NULL,
    "description" TEXT,
    "name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "uploaded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_on" DATE,
    "void_reason" TEXT,

    CONSTRAINT "patient_files_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "patient_files_void_check" CHECK (("voided_on" IS NULL) = ("void_reason" IS NULL))
);

-- CreateTable
CREATE TABLE "patient_file_contents" (
    "file_id" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,

    CONSTRAINT "patient_file_contents_pkey" PRIMARY KEY ("file_id")
);

-- Images and PDFs are already compressed: trying again only takes time.
ALTER TABLE "patient_file_contents" ALTER COLUMN "content" SET STORAGE EXTERNAL;

-- CreateIndex
CREATE INDEX "patient_files_patient_id_idx" ON "patient_files"("patient_id");

-- AddForeignKey
ALTER TABLE "patient_files" ADD CONSTRAINT "patient_files_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_files" ADD CONSTRAINT "patient_files_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_file_contents" ADD CONSTRAINT "patient_file_contents_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "patient_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The only change that a file can have is to be voided, once.
CREATE FUNCTION "reject_patient_file_change"() RETURNS trigger AS $$
DECLARE
  void_columns CONSTANT text[] := ARRAY['voided_on', 'void_reason'];
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."voided_on" IS NULL
    AND to_jsonb(OLD) - void_columns = to_jsonb(NEW) - void_columns THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'patient files cannot be changed or deleted, only voided';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "patient_files_no_change" BEFORE UPDATE OR DELETE ON "patient_files"
  FOR EACH ROW EXECUTE FUNCTION "reject_patient_file_change"();

CREATE FUNCTION "reject_patient_file_content_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'the content of a patient file cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "patient_file_contents_no_change" BEFORE UPDATE OR DELETE ON "patient_file_contents"
  FOR EACH ROW EXECUTE FUNCTION "reject_patient_file_content_change"();

-- With the id of the patient, so it is among the changes of the patient. The
-- content is in another table to stay out of here, and out of the lists.
CREATE TRIGGER "patient_files_audit" AFTER INSERT OR UPDATE OR DELETE ON "patient_files"
  FOR EACH ROW EXECUTE FUNCTION "audit_change"('patient_id');
