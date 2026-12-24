-- CreateTable
CREATE TABLE "procedures" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "procedures_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint
ALTER TABLE "procedures" ADD CONSTRAINT "procedures_price_check" CHECK ("price" >= 0);
ALTER TABLE "procedures" ADD CONSTRAINT "procedures_duration_check" CHECK ("duration_minutes" > 0);

-- AddExcludeConstraint: the names are not repeated, whatever their case
ALTER TABLE "procedures" ADD CONSTRAINT "procedures_name_excl"
  EXCLUDE USING btree ((lower("name")) WITH =);
