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
import { slugify } from "@/lib/utils";
import { type IngredientFormValues, ingredientSchema } from "@/lib/validations/category";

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
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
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

  async function handleCreate(data: IngredientFormValues) {
    const result = await createIngredient(data);
    if (!result?.error) setShowCreate(false);
    return result;
  }

  async function handleUpdate(id: string, data: IngredientFormValues) {
    const result = await updateIngredient(id, data);
    if (!result?.error) setEditingId(null);
    return result;
  }

  return (
    <div className="p-6 sm:p-8 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Ingredients</h1>
          <p className="text-sm text-gray-500 mt-0.5">{ingredients.length} total</p>
        </div>
        <Button size="sm" className="max-md:h-11" onClick={() => setShowCreate(true)} disabled={showCreate}>
          <Plus className="w-4 h-4 mr-1.5" />
          New ingredient
        </Button>
      </div>

      {showCreate && (
        <div className="mb-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">New ingredient</h2>
          <IngredientForm
            submitLabel="Create ingredient"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {ingredients.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <p className="text-lg">No ingredients yet.</p>
          <p className="text-sm mt-1">Create your first ingredient to get started.</p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-100 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Slug</TableHead>
                <TableHead className="text-center w-24">Always have</TableHead>
                <TableHead className="text-center w-24">Used in</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ingredients.map((ingredient) => (
                <Fragment key={ingredient.id}>
                  <TableRow>
                    <TableCell className="font-medium">{ingredient.name}</TableCell>
                    <TableCell className="hidden sm:table-cell text-gray-500 text-sm font-mono">
                      {ingredient.slug}
                    </TableCell>
                    <TableCell className="text-center">
                      <AlwaysHaveSwitch ingredient={ingredient} />
                    </TableCell>
                    <TableCell className="text-center">
                      {ingredient.recipes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(expandedId === ingredient.id ? null : ingredient.id)
                          }
                          className="inline-flex items-center gap-1 text-sm text-emerald-700 hover:text-emerald-800 cursor-pointer max-md:min-h-11 max-md:min-w-11 max-md:justify-center"
                        >
                          {ingredient.recipes.length}
                          {expandedId === ingredient.id ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="text-sm text-gray-400">0</span>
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
                              className="max-md:size-11 text-gray-400 hover:text-red-500"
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
                      <TableCell colSpan={5} className="bg-emerald-50/50 py-2 px-4">
                        <p className="text-xs font-medium text-gray-500 mb-1.5">Used in:</p>
                        <ul className="flex flex-col gap-1">
                          {ingredient.recipes.map(({ recipe }) => (
                            <li key={recipe.id}>
                              <Link
                                href={`/recipes?recipe=${recipe.slug}`}
                                className="text-sm text-emerald-700 hover:text-emerald-900 hover:underline"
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
                      <TableCell colSpan={5} className="bg-gray-50 p-4">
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
      )}
    </div>
  );
}
