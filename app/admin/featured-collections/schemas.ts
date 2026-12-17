import { z } from "zod";

/**
 * Form rules shared by the admin forms (client-side validation) and their
 * server actions (validated again, since anyone can call an action).
 */

const slug = z
  .string()
  .trim()
  .min(2, "Slug is required")
  .regex(/^[a-z0-9-]+$/, "Slug can only use lowercase letters, numbers and hyphens");

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(100),
  slug,
  // Set on edit only; new items go to the end of the list.
  sort_order: z.coerce.number().int("Sort order must be a whole number").min(1, "Sort order must be 1 or more").optional(),
  is_active: z.boolean(),
});

export const collectionSchema = z.object({
  category_id: z.string().uuid("Please select a category"),
  title: z.string().trim().min(2, "Title is required").max(150),
  slug,
  // Set on edit only; new items go to the end of the list.
  sort_order: z.coerce.number().int("Sort order must be a whole number").min(1, "Sort order must be 1 or more").optional(),
  is_active: z.boolean(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(200),
  slug,
  description: z.string().trim().max(5000).optional().default(""),
  is_active: z.boolean(),
});

export type CategoryInput = z.input<typeof categorySchema>;
export type CollectionInput = z.input<typeof collectionSchema>;
export type ProductInput = z.input<typeof productSchema>;

/** "Marvel Heroes!" -> "marvel-heroes" */
export const toSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
