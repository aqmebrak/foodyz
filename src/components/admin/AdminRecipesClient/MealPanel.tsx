import type { MealSummary } from "@/lib/meal-summary";

interface MealPanelProps {
  summary: MealSummary;
  /** The list is filtered to what can be cooked. */
  active: boolean;
  onToggle: () => void;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function describe({ count, useSoon }: MealSummary): string {
  const recipes = `${count} ${count === 1 ? "recipe" : "recipes"}.`;
  if (useSoon.length === 0) return recipes;
  const [first, second] = useSoon;
  const due = second ? `${capitalise(first)} and ${second} need using.` : `${capitalise(first)} needs using.`;
  return `${recipes} ${due}`;
}

export function MealPanel({ summary, active, onToggle }: MealPanelProps) {
  return (
    <section
      aria-label="What we can cook"
      className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-caramel-tint p-3.5 text-caramel md:mt-4"
    >
      <div className="min-w-0">
        <h2 className="font-display text-lg font-bold leading-tight">
          {active ? "Showing what we can cook" : summary.count > 0 ? "Cook with what we have" : "Nothing to cook yet"}
        </h2>
        {summary.count > 0 && <p className="mt-0.5 text-sm font-semibold">{describe(summary)}</p>}
      </div>
      <button
        type="button"
        onClick={onToggle}
        className="h-11 shrink-0 cursor-pointer rounded-lg bg-basil px-4 text-sm font-bold whitespace-nowrap text-on-basil hover:bg-basil/90"
      >
        {active ? "Show all" : "Show"}
      </button>
    </section>
  );
}
