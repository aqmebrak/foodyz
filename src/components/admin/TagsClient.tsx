"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Fragment, useState, useTransition } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";

import { createTag, deleteTag, updateTag } from "@/actions/tag";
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
import { cn, matchesQuery } from "@/lib/utils";
import { type TagFormValues, tagSchema } from "@/lib/validations/tag";

interface Tag {
  id: string;
  name: string;
  household: boolean;
  _count: { recipes: number };
}

interface TagsClientProps {
  tags: Tag[];
}

function TagForm({
  defaultValues,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  defaultValues?: Partial<TagFormValues>;
  onSubmit: (data: TagFormValues) => Promise<{ error?: string } | void>;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<TagFormValues>({
    resolver: standardSchemaResolver(tagSchema) as Resolver<TagFormValues>,
    defaultValues: { name: "", household: false, ...defaultValues },
  });

  function handleSubmit(data: TagFormValues) {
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
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Dessert" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="household"
          render={({ field }) => (
            <FormItem className="flex min-h-11 items-center gap-3">
              <FormControl>
                <Switch checked={field.value ?? false} onCheckedChange={field.onChange} />
              </FormControl>
              <FormLabel className="min-h-11 flex-1 items-center">Household (not food)</FormLabel>
            </FormItem>
          )}
        />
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

export function TagsClient({ tags }: TagsClientProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const shown = tags.filter((item) => matchesQuery(query, item.name));

  async function handleCreate(data: TagFormValues) {
    const result = await createTag(data);
    if (!result?.error) {
      setShowCreate(false);
      setQuery(""); // the new row must not be hidden by the search
    }
    return result;
  }

  async function handleUpdate(id: string, data: TagFormValues) {
    const result = await updateTag(id, data);
    if (!result?.error) setEditingId(null);
    return result;
  }

  return (
    <div className="px-4 py-5 md:p-8 max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Tags</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{tags.length} total</p>
        </div>
        <Button size="sm" className="max-md:h-11" onClick={() => setShowCreate(true)} disabled={showCreate}>
          <Plus className="w-4 h-4 mr-1.5" />
          New tag
        </Button>
      </div>

      {showCreate && (
        <div className="mb-6 p-4 border border-steam rounded-lg bg-panel">
          <h2 className="text-sm font-semibold text-ink mb-3">New tag</h2>
          <TagForm
            submitLabel="Create tag"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {tags.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg">No tags yet.</p>
          <p className="text-sm mt-1">Create your first tag to get started.</p>
        </div>
      ) : (
        <>
        <ListSearch value={query} onChange={setQuery} label="Search tags" />
        {shown.length === 0 && <p className="py-12 text-center text-base text-muted-foreground">Nothing matches.</p>}
        <div className={cn("rounded-lg border border-steam bg-card overflow-hidden", shown.length === 0 && "hidden")}>
          <Table>
            <TableHeader>
              <TableRow className="bg-panel">
                <TableHead>Name</TableHead>
                <TableHead>Recipes</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((tag) => (
                <Fragment key={tag.id}>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">
                      {tag.name}
                      {tag.household && (
                        <span className="block w-fit rounded-full bg-panel px-2 py-0.5 text-xs font-medium text-muted-foreground sm:ml-2 sm:inline">
                          Household
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{tag._count.recipes}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="max-md:size-11"
                          onClick={() =>
                            setEditingId(editingId === tag.id ? null : tag.id)
                          }
                        >
                          {editingId === tag.id ? (
                            <X className="w-4 h-4" />
                          ) : (
                            <Pencil className="w-4 h-4" />
                          )}
                        </Button>
                        <ConfirmDialog
                          title="Delete tag?"
                          description={`"${tag.name}" will be removed from ${tag._count.recipes} recipe(s). Recipes are kept.`}
                          action={async () => {
                            const result = await deleteTag(tag.id);
                            if (result?.error) toast.error(result.error);
                          }}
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
                  {editingId === tag.id && (
                    <TableRow key={`${tag.id}-edit`}>
                      <TableCell colSpan={3} className="bg-panel p-4">
                        <TagForm
                          defaultValues={{ name: tag.name, household: tag.household }}
                          submitLabel="Save changes"
                          onSubmit={(data) => handleUpdate(tag.id, data)}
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
