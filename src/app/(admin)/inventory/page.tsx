import type { Metadata } from "next";

import { getAllIngredients } from "@/actions/recipe";
import { InventoryClient } from "@/components/inventory/InventoryClient";
import { todayInParis } from "@/lib/expiry";
import { countIncompleteProducts, getInventory } from "@/lib/inventory";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const [items, ingredients, incomplete] = await Promise.all([
    getInventory(),
    getAllIngredients(),
    countIncompleteProducts(),
  ]);
  return (
    <InventoryClient
      items={items}
      ingredients={ingredients.map(({ id, name }) => ({ id, name }))}
      today={todayInParis()}
      incomplete={incomplete}
    />
  );
}
