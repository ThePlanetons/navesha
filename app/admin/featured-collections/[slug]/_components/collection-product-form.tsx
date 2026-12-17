"use client";

import { zodResolver } from "@hookform/resolvers/zod";

import { useState } from "react";

import { useForm } from "react-hook-form";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldTitle, } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { runAction } from "@/lib/actions/run-action";

import { productSchema, ProductInput, toSlug } from "../../schemas";
import { saveProduct } from "../actions";

export type CollectionProduct = {
  id: string;
  collection_id: string;
  sku?: string | null;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  collection_product_images?: {
    image_url: string;
    image_role: "thumbnail" | "gallery" | "zoom";
    sort_order: number;
  }[];
};

type FormValues = ProductInput;

/** A collection a product can be tagged with. */
export type CollectionOption = { id: string; title: string };

type CollectionProductFormProps = {
  /** The collection the product goes in (preselected when picking). */
  collectionId?: string;

  /**
   * When given, the form shows a Collection picker so the product can be
   * added to (or moved to) any of these collections.
   */
  collections?: CollectionOption[];

  initialData?: CollectionProduct;

  onSuccess?: () => void;
};

export default function CollectionProductForm({ collectionId, collections, initialData, onSuccess, }: CollectionProductFormProps) {
  const isEdit = !!initialData;

  const [tag, setTag] = useState(initialData?.collection_id ?? collectionId ?? "");
  const [tagError, setTagError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<FormValues>({
    resolver:
      zodResolver(productSchema),

    defaultValues: {
      name: initialData?.name || "",
      slug: initialData?.slug || "",
      description: initialData?.description || "",
      is_active: initialData?.is_active ?? true,
    },
  });

  const isActive = watch("is_active");

  const onSubmit = async (values: FormValues) => {
    if (!tag) {
      setTagError("Please choose a collection for this product.");
      return;
    }

    const result = await runAction(() =>
      saveProduct(tag, initialData?.id ?? null, values)
    );

    if (!result.ok) return;

    if (!isEdit) reset();

    onSuccess?.();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldSet className="space-y-5 gap-0">
        <FieldGroup>
          {/* Collection (the product's tag) */}
          {collections && (
            <Field>
              <FieldLabel>
                Collection
              </FieldLabel>

              <FieldContent>
                <Select
                  value={tag}
                  onValueChange={(value) => {
                    setTag(value);
                    setTagError(null);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select collection" />
                  </SelectTrigger>

                  <SelectContent>
                    {collections.map((collection) => (
                      <SelectItem key={collection.id} value={collection.id}>
                        {collection.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <FieldDescription className="!mt-0.5">
                  {isEdit
                    ? "Moving it keeps its SKU, so past orders still match"
                    : "The product is listed in this collection"}
                </FieldDescription>

                {tagError && <FieldError>{tagError}</FieldError>}
              </FieldContent>
            </Field>
          )}

          {/* Name */}
          <Field>
            <FieldLabel>
              Product Name
            </FieldLabel>

            <FieldContent>
              <Input
                placeholder="Spider Man with MJ"
                {...register("name")}
                onChange={(e) => {
                  const value = e.target.value;

                  setValue("name", value);

                  setValue("slug", toSlug(value));
                }}
              />

              <FieldDescription className="!mt-0.5">
                Product display
                name
              </FieldDescription>

              {errors.name && (
                <FieldError>
                  {errors.name.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {/* Slug */}
          <Field>
            <FieldLabel>
              Slug
            </FieldLabel>

            <FieldContent>
              <Input
                placeholder="spider-man-with-mj"
                {...register("slug")}
              />

              <FieldDescription className="!mt-0.5">
                Used in product
                URLs
              </FieldDescription>

              {errors.slug && (
                <FieldError>
                  {errors.slug.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {/* Description */}
          <Field>
            <FieldLabel>
              Description
            </FieldLabel>

            <FieldContent>
              <Textarea
                rows={5}
                placeholder="Write product description..."
                {...register("description")}
              />

              <FieldDescription className="!mt-0.5">
                Optional product
                description
              </FieldDescription>

              {errors.description && (
                <FieldError>
                  {errors.description.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {/* Active Status */}
          <FieldLabel htmlFor="is_active">
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>
                  Active Status
                </FieldTitle>

                <FieldDescription className="!mt-0.5">
                  Enable or disable this product
                </FieldDescription>
              </FieldContent>

              <Switch
                id="is_active"
                checked={isActive}
                onCheckedChange={(checked) =>
                  setValue("is_active", checked)
                }
              />
            </Field>
          </FieldLabel>
        </FieldGroup>

        {/* Submit */}
        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="rounded-xl">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />

                {isEdit ? "Updating..." : "Creating..."}
              </>
            ) : (
              <>
                {isEdit ? "Update Product" : "Create Product"}
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}