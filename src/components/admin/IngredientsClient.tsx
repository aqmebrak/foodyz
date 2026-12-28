"use client";

import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useState, useTransition } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";

import { createIngredient, deleteIngredient, setAlwaysHave, updateIngredient } from "@/actions/ingredient";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ListSearch } from "@/components/admin/ListSearch";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, matchesQuery,slugify } from "@/lib/utils";
import { type IngredientFormValues, ingredientSchema } from "@/lib/validations/lookups";

interface RecipeRef {
  id: string;
  title: string;
  slug: string;
}

interface Ingredient {
  id: string;
  name: string;
  slug: string;
  alwaysHave: boolean;
  recipes: { recipe: RecipeRef }[];
}

interface IngredientsClientProps {
  ingredients: Ingredient[];
}

/** Water, salt...: never counts as missing when matching recipes with the inventory. */
function AlwaysHaveSwitch({ ingredient }: { ingredient: Ingredient }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Switch
      checked={ingredient.alwaysHave}
      disabled={isPending}
      aria-label={`Always have ${ingredient.name}`}
      onCheckedChange={(checked) =>
        startTransition(async () => {
          const result = await setAlwaysHave(ingredient.id, checked);
          if (result?.error) toast.error(result.error);
        })
      }
    />
  );
}

function IngredientForm({
  defaultValues,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  defaultValues?: Partial<IngredientFormValues>;
  onSubmit: (data: IngredientFormValues) => Promise<{ error?: string } | void>;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<IngredientFormValues>({
    resolver: standardSchemaResolver(ingredientSchema) as Resolver<IngredientFormValues>,
    defaultValues: { name: "", slug: "", ...defaultValues },
  });

  function handleNameChange(value: string) {
    form.setValue("name", value);
    if (!defaultValues?.slug) {
      form.setValue("slug", slugify(value));
    }
  }

  function handleSubmit(data: IngredientFormValues) {
    setServerError(null);
    startTransition(async () => {
      const result = await onSubmit(data);
      if (result?.error) setServerError(result.error);
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-3">
        {serverError && (
          <p className="text-sm text-paprika bg-paprika-tint border border-paprika/40 rounded px-3 py-2">
            {serverError}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="olive oil"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="slug"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Slug</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="olive-oil" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex gap-2 pt-1">
          <Button type="submit" size="sm" className="max-md:h-11" disabled={isPending}>
            {isPending ? "Saving…" : submitLabel}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" className="max-md:h-11" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </Form>
  );
}

export function IngredientsClient({ ingredients }: IngredientsClientProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const shown = ingredients.filter((item) => matchesQuery(query, item.name));

  async function handleCreate(data: IngredientFormValues) {
    const result = await createIngredient(data);
    if (!result?.error) {
      setShowCreate(false);
      setQuery(""); // the new row must not be hidden by the search
    }
    return result;
  }

  async function handleUpdate(id: string, data: IngredientFormValues) {
    const result = await updateIngredient(id, data);
    if (!result?.error) setEditingId(null);
    return result;
  }

  return (
    <div className="px-4 py-5 md:p-8 max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Ingredients</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{ingredients.length} total</p>
        </div>
        <Button size="sm" className="max-md:h-11" onClick={() => setShowCreate(true)} disabled={showCreate}>
          <Plus className="w-4 h-4 mr-1.5" />
          New ingredient
        </Button>
      </div>

      {showCreate && (
        <div className="mb-6 p-4 border border-steam rounded-lg bg-panel">
          <h2 className="text-sm font-semibold text-ink mb-3">New ingredient</h2>
          <IngredientForm
            submitLabel="Create ingredient"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {ingredients.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg">No ingredients yet.</p>
          <p className="text-sm mt-1">Create your first ingredient to get started.</p>
        </div>
      ) : (
        <>
        <ListSearch value={query} onChange={setQuery} label="Search ingredients" />
        {shown.length === 0 && <p className="py-12 text-center text-base text-muted-foreground">Nothing matches.</p>}
        <div className={cn("rounded-lg border border-steam bg-card overflow-hidden", shown.length === 0 && "hidden")}>
          <Table>
            <TableHeader>
              <TableRow className="bg-panel">
                <TableHead>Name</TableHead>
                <TableHead className="hidden text-center w-24 md:table-cell">Always have</TableHead>
                <TableHead className="hidden text-center w-24 md:table-cell">Used in</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((ingredient) => (
                <Fragment key={ingredient.id}>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">
                      {ingredient.name}
                      {/* Phones have no room for the two middle columns. */}
                      <div className="flex flex-wrap items-center gap-x-4 font-normal md:hidden">
                        <label className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                          <AlwaysHaveSwitch ingredient={ingredient} />
                          Always have
                        </label>
                        {ingredient.recipes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expandedId === ingredient.id ? null : ingredient.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-sm text-basil hover:underline max-md:min-h-11"
                        >
                          <span className="md:hidden">Used in</span>
                          {ingredient.recipes.length}
                          {expandedId === ingredient.id ? (
                            <ChevronDown className="size-3.5" />
                          ) : (
                            <ChevronRight className="size-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          <span className="md:hidden">Used in </span>0
                        </span>
                      )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-center md:table-cell">
                      <AlwaysHaveSwitch ingredient={ingredient} />
                    </TableCell>
                    <TableCell className="hidden text-center md:table-cell">
                      {ingredient.recipes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expandedId === ingredient.id ? null : ingredient.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-sm text-basil hover:underline max-md:min-h-11"
                        >
                          <span className="md:hidden">Used in</span>
                          {ingredient.recipes.length}
                          {expandedId === ingredient.id ? (
                            <ChevronDown className="size-3.5" />
                          ) : (
                            <ChevronRight className="size-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          <span className="md:hidden">Used in </span>0
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="max-md:size-11"
                          onClick={() =>
                            setEditingId(editingId === ingredient.id ? null : ingredient.id)
                          }
                        >
                          {editingId === ingredient.id ? (
                            <X className="w-4 h-4" />
                          ) : (
                            <Pencil className="w-4 h-4" />
                          )}
                        </Button>
                        <ConfirmDialog
                          title="Delete ingredient?"
                          description={`"${ingredient.name}" will be permanently deleted.`}
                          action={deleteIngredient.bind(null, ingredient.id)}
                          trigger={
                            <Button
                              variant="ghost"
                              size="icon"
                              className="max-md:size-11 text-muted-foreground hover:text-paprika"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          }
                        />
                      </div>
                    </TableCell>
                  </TableRow>

                  {/* Recipe usage list */}
                  {expandedId === ingredient.id && ingredient.recipes.length > 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="bg-basil-tint/50 py-2 px-4">
                        <p className="text-xs font-medium text-muted-foreground mb-1.5">Used in:</p>
                        <ul className="flex flex-col gap-1">
                          {ingredient.recipes.map(({ recipe }) => (
                            <li key={recipe.id}>
                              <Link
                                href={`/recipes/${recipe.slug}`}
                                className="text-sm text-basil hover:text-basil hover:underline"
                              >
                                {recipe.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </TableCell>
                    </TableRow>
                  )}

                  {/* Edit form */}
                  {editingId === ingredient.id && (
                    <TableRow key={`${ingredient.id}-edit`}>
                      <TableCell colSpan={5} className="bg-panel p-4">
                        <IngredientForm
                          defaultValues={{
                            name: ingredient.name,
                            slug: ingredient.slug,
                          }}
                          submitLabel="Save changes"
                          onSubmit={(data) => handleUpdate(ingredient.id, data)}
                          onCancel={() => setEditingId(null)}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}
    </div>
  );
}
