-- Keep category names as tags (tags are what recipes use)
INSERT INTO "Tag" ("id", "name", "slug")
SELECT "id", "name", "slug" FROM "Category"
ON CONFLICT DO NOTHING;

-- Names still missing lost on the slug only (an old category slug did not follow a rename)
INSERT INTO "Tag" ("id", "name", "slug")
SELECT "id", "name", "slug" || '-' || "id" FROM "Category" c
WHERE NOT EXISTS (SELECT 1 FROM "Tag" t WHERE t."name" = c."name");

-- DropTable
DROP TABLE "Category";

