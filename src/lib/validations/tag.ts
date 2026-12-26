import { z } from "zod";

import { slugify } from "@/lib/utils";

export const tagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(50)
    .refine((name) => slugify(name) !== "", "Name needs at least one letter or number"),
});

export type TagFormValues = z.infer<typeof tagSchema>;
