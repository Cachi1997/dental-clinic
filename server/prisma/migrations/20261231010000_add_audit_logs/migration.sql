-- CreateEnum
CREATE TYPE "audit_action" AS ENUM ('CREATE', 'UPDATE', 'DELETE');

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "occurred_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" INTEGER,
    "table_name" TEXT NOT NULL,
    "record_id" INTEGER NOT NULL,
    "action" "audit_action" NOT NULL,
    "old_data" JSONB,
    "new_data" JSONB,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_table_name_record_id_idx" ON "audit_logs"("table_name", "record_id");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Stores each change of a row, in the same transaction. The API leaves who is
-- making it in app.user_id. The argument is the column with the id: tables that
-- belong to another one use the id of that one.
CREATE FUNCTION "audit_change"() RETURNS trigger AS $$
DECLARE
  hidden CONSTANT text[] := ARRAY['password_hash', 'search_text', 'created_at', 'updated_at'];
  old_row jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  new_row jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  old_data jsonb := old_row - hidden;
  new_data jsonb := new_row - hidden;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- That it changed, but never the values.
    IF old_row -> 'password_hash' IS DISTINCT FROM new_row -> 'password_hash' THEN
      new_data := new_data || '{"password_changed": true}';
    END IF;
    IF old_data = new_data THEN
      RETURN NULL;
    END IF;
  END IF;

  INSERT INTO "audit_logs" ("user_id", "table_name", "record_id", "action", "old_data", "new_data")
  VALUES (
    NULLIF(current_setting('app.user_id', true), '')::integer,
    TG_TABLE_NAME,
    (COALESCE(new_row, old_row) ->> TG_ARGV[0])::integer,
    (CASE TG_OP WHEN 'INSERT' THEN 'CREATE' ELSE TG_OP END)::"audit_action",
    old_data,
    new_data
  );
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Every table that the API changes, except clinical_notes, which keeps its own
-- history, and sessions, which are not data of the clinic.
DO $$
DECLARE
  audited text[];
BEGIN
  FOREACH audited SLICE 1 IN ARRAY ARRAY[
    ['patients', 'id'],
    ['insurers', 'id'],
    ['insurance_plans', 'id'],
    ['coverages', 'insurance_plan_id'],
    ['practitioners', 'id'],
    ['chairs', 'id'],
    ['procedures', 'id'],
    ['appointments', 'id'],
    ['appointment_procedures', 'appointment_id'],
    ['schedule_blocks', 'id'],
    ['opening_profiles', 'id'],
    ['opening_ranges', 'profile_id'],
    ['treatment_plans', 'id'],
    ['treatment_plan_items', 'treatment_plan_id'],
    ['payments', 'treatment_plan_id'],
    ['users', 'id']
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION audit_change(%L)',
      audited[1] || '_audit', audited[1], audited[2]
    );
  END LOOP;
END;
$$;

-- The history is only added to.
CREATE FUNCTION "reject_audit_log_change"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit logs cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_no_change" BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION "reject_audit_log_change"();
