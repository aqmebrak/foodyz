import { normalizeStr } from "@/lib/utils";

function tokens(s: string): string[] {
  return normalizeStr(s)
    .replace(/œ/g, "oe")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((t) => (t.length > 3 && /[sx]$/.test(t) ? t.slice(0, -1) : t));
}

/**
 * Best guess of the recipe ingredient a product stands for: the longest ingredient name whose
 * words all appear, in order, in the product name; the earliest one wins a tie. Only a
 * suggestion: "Pâte à tartiner noisettes" does contain "noisette".
 */
export function suggestIngredient<T extends { id: string; name: string }>(
  productName: string,
  ingredients: T[],
): T | null {
  const words = tokens(productName);
  let best: { item: T; length: number; at: number } | null = null;
  for (const item of ingredients) {
    const wanted = tokens(item.name);
    if (wanted.length === 0) continue;
    const at = words.indexOf(wanted[0]);
    let from = at;
    const all = wanted.every((w) => {
      const i = from < 0 ? -1 : words.indexOf(w, from);
      from = i + 1;
      return i >= 0;
    });
    if (!all) continue;
    if (!best || wanted.length > best.length || (wanted.length === best.length && at < best.at)) {
      best = { item, length: wanted.length, at };
    }
  }
  return best?.item ?? null;
}

/**
 * Only when the product name opens with the ingredient: "Avocat Hass Bio" is an avocat, while
 * "Compote pomme" isn't a pomme. Safe enough to preselect.
 */
export function confidentIngredient<T extends { id: string; name: string }>(
  productName: string,
  ingredients: T[],
): T | null {
  const guess = suggestIngredient(productName, ingredients);
  return guess && tokens(productName)[0] === tokens(guess.name)[0] ? guess : null;
}
