import type { Metadata } from "next";

import { getTags } from "@/actions/tag";
import { TagsClient } from "@/components/admin/TagsClient";

export const metadata: Metadata = { title: "Tags — Admin" };

export default async function AdminTagsPage() {
  const tags = await getTags();
  return <TagsClient tags={tags} />;
}
