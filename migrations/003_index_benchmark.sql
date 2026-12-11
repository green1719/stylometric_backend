-- Run with psql -f after seeding. Both EXPLAIN calls execute the same query.
-- The transaction restores the index automatically after the no-index test.
EXPLAIN (ANALYZE, BUFFERS)
SELECT "ID" FROM "StylometrySamples"
WHERE "Status" = 'published' AND "AverageSentenceLength" <= 4.5
ORDER BY "AverageSentenceLength", "ID" LIMIT 20 OFFSET 200;
BEGIN;
DROP INDEX "idx_samples_published_length_id";
EXPLAIN (ANALYZE, BUFFERS)
SELECT "ID" FROM "StylometrySamples"
WHERE "Status" = 'published' AND "AverageSentenceLength" <= 4.5
ORDER BY "AverageSentenceLength", "ID" LIMIT 20 OFFSET 200;
ROLLBACK;
