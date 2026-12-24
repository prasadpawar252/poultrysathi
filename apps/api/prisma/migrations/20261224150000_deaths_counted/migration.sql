-- False when a day has feed, water or eggs but nobody has said how many birds died. Zero is then "not counted", not "none died".
ALTER TABLE "DailyRecord" ADD COLUMN "deathsCounted" BOOLEAN NOT NULL DEFAULT true;
