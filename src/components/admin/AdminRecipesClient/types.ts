import type { FilterableRecipe } from "@/lib/recipe-filters";

export interface Recipe {
  id: string;
  title: string;
  slug: string;
  published: boolean;
  difficulty: string;
  prepTime: number;
  cookTime: number;
  servings: number;
  featuredImage: string | null;
  tags: Array<{ tag: { name: string; slug: string; household: boolean } }>;
  ingredients: Array<{ ingredient: { name: string } }>;
  availability?: FilterableRecipe["availability"];
}
