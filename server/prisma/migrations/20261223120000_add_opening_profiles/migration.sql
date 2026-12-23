-- CreateTable
CREATE TABLE "opening_profiles" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "starts_on" DATE,
    "ends_on" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "opening_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "opening_profiles_name_key" ON "opening_profiles"("name");

-- AddCheckConstraint: both dates or none, in order
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_dates_check"
  CHECK (("starts_on" IS NULL) = ("ends_on" IS NULL) AND "ends_on" >= "starts_on");

-- AddCheckConstraint: the default one is for the days without another profile,
-- so it has no dates of its own
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_default_without_dates_check"
  CHECK (NOT ("is_default" AND "starts_on" IS NOT NULL));

-- AddExcludeConstraint: only one profile is the default
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_single_default_excl"
  EXCLUDE USING btree ("is_default" WITH =) WHERE ("is_default");

-- AddExcludeConstraint: a day belongs to one profile at most. '[]' includes
-- both dates.
ALTER TABLE "opening_profiles" ADD CONSTRAINT "opening_profiles_dates_overlap_excl"
  EXCLUDE USING gist (daterange("starts_on", "ends_on", '[]') WITH &&)
  WHERE ("starts_on" IS NOT NULL);

-- The hours there were become the default profile.
INSERT INTO "opening_profiles" ("name", "is_default", "updated_at")
  VALUES ('Habitual', true, CURRENT_TIMESTAMP);

-- AlterTable
ALTER TABLE "opening_ranges" ADD COLUMN "profile_id" INTEGER;
UPDATE "opening_ranges" SET "profile_id" = (SELECT "id" FROM "opening_profiles");
ALTER TABLE "opening_ranges" ALTER COLUMN "profile_id" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "opening_ranges" ADD CONSTRAINT "opening_ranges_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "opening_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The ranges of a day cannot overlap in the same profile.
ALTER TABLE "opening_ranges" DROP CONSTRAINT "opening_ranges_overlap_excl";
ALTER TABLE "opening_ranges" ADD CONSTRAINT "opening_ranges_overlap_excl"
  EXCLUDE USING gist ("profile_id" WITH =, "weekday" WITH =, int4range("start_minute", "end_minute") WITH &&);
