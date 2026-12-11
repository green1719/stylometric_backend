-- Run explicitly after the application has created its schema and seed user.
-- Re-running adds no duplicate demonstration cards.
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS "idx_demo_sample_author" ON "StylometrySamples" ("TextCreator") WHERE "TextCreator" LIKE 'Демо автор %';
INSERT INTO "StylometrySamples"
  ("TextCreator", "ShortDescription", "Status", "ImageURL", "VideoURL",
   "AverageSentenceLength", "ConjunctionFrequency", "CreatorID", "CreatedAt")
SELECT 'Демо автор ' || lpad(n::text, 6, '0'),
       'Учебный текстовый образец № ' || n || ' для проверки фильтрации и пагинации.',
       'published', '/stylometry_static/stylometry_default_image.svg',
       '/stylometry_static/stylometry_default_video.svg',
       4 + (n % 261)::numeric / 10, (n % 101)::numeric / 10,
       (SELECT "ID" FROM "Users" ORDER BY "ID" LIMIT 1), NOW()
FROM generate_series(1, 120000) AS n
ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS "idx_samples_published_length_id" ON "StylometrySamples" ("AverageSentenceLength", "ID") WHERE "Status" = 'published';
ANALYZE "StylometrySamples";
COMMIT;
