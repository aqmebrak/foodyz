"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Fragment, useState, useTransition } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";

import { createUnit, deleteUnit,updateUnit } from "@/actions/unit";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, matchesQuery, unitLabel } from "@/lib/utils";
import { type UnitFormValues,unitSchema } from "@/lib/validations/lookups";

interface Unit {
  id: string;
  name: string;
  abbreviation: string;
}

interface UnitsClientProps {
  units: Unit[];
}

function UnitForm({
  defaultValues,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  defaultValues?: Partial<UnitFormValues>;
  onSubmit: (data: UnitFormValues) => Promise<{ error?: string } | void>;
  onCancel?: () => void;
  submitLabel: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<UnitFormValues>({
    resolver: standardSchemaResolver(unitSchema) as Resolver<UnitFormValues>,
    defaultValues: { name: "", abbreviation: "", ...defaultValues },
  });

  function handleSubmit(data: UnitFormValues) {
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
                  <Input {...field} placeholder="gram" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="abbreviation"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Abbreviation</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="g" />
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

export function UnitsClient({ units }: UnitsClientProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [query, setQuery] = useState("");
  const shown = units.filter((item) => matchesQuery(query, item.name, item.abbreviation));

  async function handleCreate(data: UnitFormValues) {
    const result = await createUnit(data);
    if (!result?.error) {
      setShowCreate(false);
      setQuery(""); // the new row must not be hidden by the search
    }
    return result;
  }

  async function handleUpdate(id: string, data: UnitFormValues) {
    const result = await updateUnit(id, data);
    if (!result?.error) setEditingId(null);
    return result;
  }

  return (
    <div className="px-4 py-5 md:p-8 max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Units</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{units.length} total</p>
        </div>
        <Button size="sm" className="max-md:h-11" onClick={() => setShowCreate(true)} disabled={showCreate}>
          <Plus className="w-4 h-4 mr-1.5" />
          New unit
        </Button>
      </div>

      {showCreate && (
        <div className="mb-6 p-4 border border-steam rounded-lg bg-panel">
          <h2 className="text-sm font-semibold text-ink mb-3">New unit</h2>
          <UnitForm
            submitLabel="Create unit"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
          />
        </div>
      )}

      {units.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <p className="text-lg">No units yet.</p>
          <p className="text-sm mt-1">Create your first unit to get started.</p>
        </div>
      ) : (
        <>
        <ListSearch value={query} onChange={setQuery} label="Search units" />
        {shown.length === 0 && <p className="py-12 text-center text-base text-muted-foreground">Nothing matches.</p>}
        <div className={cn("rounded-lg border border-steam bg-card overflow-hidden", shown.length === 0 && "hidden")}>
          <Table>
            <TableHeader>
              <TableRow className="bg-panel">
                <TableHead>Name</TableHead>
                <TableHead>
                  <abbr title="Abbreviation" className="no-underline min-[375px]:hidden">Abbr.</abbr>
                  <span className="max-[374px]:hidden">Abbreviation</span>
                </TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((unit) => (
                <Fragment key={unit.id}>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">{unit.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {unitLabel(unit) || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="max-md:size-11"
                          onClick={() =>
                            setEditingId(editingId === unit.id ? null : unit.id)
                          }
                        >
                          {editingId === unit.id ? (
                            <X className="w-4 h-4" />
                          ) : (
                            <Pencil className="w-4 h-4" />
                          )}
                        </Button>
                        <ConfirmDialog
                          title="Delete unit?"
                          description={`"${unit.name}" will be permanently deleted.`}
                          action={deleteUnit.bind(null, unit.id)}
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
                  {editingId === unit.id && (
                    <TableRow key={`${unit.id}-edit`}>
                      <TableCell colSpan={3} className="bg-panel p-4">
                        <UnitForm
                          defaultValues={{
                            name: unit.name,
                            abbreviation: unit.abbreviation,
                          }}
                          submitLabel="Save changes"
                          onSubmit={(data) => handleUpdate(unit.id, data)}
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
