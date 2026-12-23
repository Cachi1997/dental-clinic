-- CreateTable
CREATE TABLE "opening_ranges" (
    "id" SERIAL NOT NULL,
    "weekday" INTEGER NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,

    CONSTRAINT "opening_ranges_pkey" PRIMARY KEY ("id")
);

-- AddCheckConstraint: Monday is 1 and Sunday is 7
ALTER TABLE "opening_ranges" ADD CONSTRAINT "opening_ranges_weekday_check" CHECK ("weekday" BETWEEN 1 AND 7);

-- AddCheckConstraint: inside one day, and it ends after it starts
ALTER TABLE "opening_ranges" ADD CONSTRAINT "opening_ranges_minutes_check"
  CHECK ("start_minute" >= 0 AND "end_minute" <= 1440 AND "end_minute" > "start_minute");

-- AddExcludeConstraint: the ranges of a day cannot overlap. int4range includes
-- the start and not the end, like the ranges of the appointments.
ALTER TABLE "opening_ranges" ADD CONSTRAINT "opening_ranges_overlap_excl"
  EXCLUDE USING gist ("weekday" WITH =, int4range("start_minute", "end_minute") WITH &&);

-- The hours to begin with: Monday to Friday from 9 to 20, and Saturday from 9
-- to 13.
INSERT INTO "opening_ranges" ("weekday", "start_minute", "end_minute") VALUES
  (1, 540, 1200),
  (2, 540, 1200),
  (3, 540, 1200),
  (4, 540, 1200),
  (5, 540, 1200),
  (6, 540, 780);
