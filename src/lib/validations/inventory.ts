import { z } from "zod";

export const BASE_UNITS = ["GRAM", "MILLILITRE", "PIECE"] as const;
export const LOCATIONS = ["FRIDGE", "FREEZER", "CUPBOARD"] as const;
export const DATE_KINDS = ["USE_BY", "BEST_BEFORE"] as const;

export const LOCATION_LABEL: Record<(typeof LOCATIONS)[number], string> = {
  FRIDGE: "Fridge",
  FREEZER: "Freezer",
  CUPBOARD: "Cupboard",
};

export const idSchema = z.string().min(1, "Invalid id").max(50);

const amount = z.number().finite().positive().max(100_000);
const per100 = z.number().finite().min(0).max(1000).nullable();

const isoDate = z.iso.date("Enter a valid date");

const productFields = {
  name: z.string().trim().min(1, "Name is required").max(200),
  brand: z.string().trim().max(100).nullable(),
  packSize: amount.nullable(),
  baseUnit: z.enum(BASE_UNITS),
  ingredientId: idSchema.nullable(),
};

export const newProductSchema = z.object({
  ...productFields,
  barcode: z.string().max(20).nullable(),
  imageUrl: z.string().startsWith("https://images.openfoodfacts.org/").max(500).nullable(),
  /** Open Food Facts answered about it, even with "unknown". */
  lookedUp: z.boolean(),
  energyKcal: per100,
  protein: per100,
  carbs: per100,
  sugars: per100,
  lactose: per100,
  fat: per100,
  saturatedFat: per100,
  fibre: per100,
  salt: per100,
});

export const updateProductSchema = z.object(productFields);

const stockFields = {
  location: z.enum(LOCATIONS),
  expiresAt: isoDate.nullable(),
  dateKind: z.enum(DATE_KINDS).nullable(),
};

export const setExpirySchema = z.object({
  expiresAt: stockFields.expiresAt,
  dateKind: stockFields.dateKind,
});

export type SetExpiryValues = z.infer<typeof setExpirySchema>;

export const addStockSchema = z
  .object({
    productId: idSchema.optional(),
    product: newProductSchema.optional(),
    packs: z.number().int().min(1, "At least 1 pack").max(50, "50 packs at most"),
    ...stockFields,
  })
  .refine((v) => !!v.productId !== !!v.product, "Choose a product");

export const importDeliverySchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(40),
  deliveredAt: isoDate,
  lines: z
    .array(
      z
        .object({
          productId: idSchema.optional(),
          product: newProductSchema.optional(),
          packs: z.number().int().min(1).max(200),
          /** Weight in grams of this very pack, for food sold by weight. */
          weight: amount.nullable(),
          ...stockFields,
        })
        .refine((v) => !!v.productId !== !!v.product, "Choose a product"),
    )
    .min(1, "Select at least one product")
    .max(150),
});

export const updateStockSchema = z.object(stockFields);

export const setRemainingSchema = z.object({
  left: z.number().finite().min(0).max(100_000),
  reason: z.enum(["CONSUMED", "DISCARDED"]),
});

export const cookSchema = z.object({
  recipeId: idSchema,
  servings: z.number().int().min(1).max(100),
  used: z
    .array(z.object({ stockItemId: idSchema, amount: amount }))
    .max(200)
    .refine((l) => new Set(l.map((u) => u.stockItemId)).size === l.length, "Duplicate pack"),
});

export type NewProductValues = z.infer<typeof newProductSchema>;
export type UpdateProductValues = z.infer<typeof updateProductSchema>;
export type AddStockValues = z.infer<typeof addStockSchema>;
export type ImportDeliveryValues = z.infer<typeof importDeliverySchema>;
export type UpdateStockValues = z.infer<typeof updateStockSchema>;
export type SetRemainingValues = z.infer<typeof setRemainingSchema>;
export type CookValues = z.infer<typeof cookSchema>;
