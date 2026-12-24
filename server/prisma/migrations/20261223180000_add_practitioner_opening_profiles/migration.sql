-- AlterTable
ALTER TABLE "opening_profiles" ADD COLUMN "practitioner_id" INTEGER;

-- AddForeignKey
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "practitioners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- These rules now apply to the profiles of each owner. The clinic has no id, so
-- it takes part as 0: two NULL values would never count as equal.

-- DropIndex
DROP INDEX "opening_profiles_name_key";

-- AddExcludeConstraint: the names of an owner are not repeated
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_name_excl"
  EXCLUDE USING btree ((COALESCE("practitioner_id", 0)) WITH =, (lower("name")) WITH =);

-- An owner has one default profile at most.
ALTER TABLE "opening_profiles" DROP CONSTRAINT "opening_profiles_single_default_excl";
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_single_default_excl"
  EXCLUDE USING btree ((COALESCE("practitioner_id", 0)) WITH =) WHERE ("is_default");

-- A day belongs to one profile of each owner at most.
ALTER TABLE "opening_profiles" DROP CONSTRAINT "opening_profiles_dates_overlap_excl";
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_dates_overlap_excl"
  EXCLUDE USING gist ((COALESCE("practitioner_id", 0)) WITH =, daterange("starts_on", "ends_on", '[]') WITH &&)
  WHERE ("starts_on" IS NOT NULL);
