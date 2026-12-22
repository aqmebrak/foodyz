-- Keep category names as tags (tags are what recipes use)
INSERT INTO "Tag" ("id", "name", "slug")
SELECT "id", "name", "slug" FROM "Category"
ON CONFLICT DO NOTHING;

-- DropTable
DROP TABLE "Category";

