"use client";

import { useEffect, useState } from "react";

import { zodResolver } from "@hookform/resolvers/zod";

import { useForm } from "react-hook-form";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldTitle, } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { runAction } from "@/lib/actions/run-action";

import { CollectionCategory, getCategories, saveCollection } from "./actions";
import { collectionSchema, CollectionInput, toSlug } from "./schemas";

export type PopularCollection = {
  id: string;
  category_id: string;
  title: string;
  slug: string;
  is_active: boolean;
  sort_order: number;

  collection_categories?: {
    name: string;
  };
};

type CollectionFormProps = {
  initialData?: PopularCollection;

  onSuccess?: () => void;
};

export default function CollectionForm({ initialData, onSuccess, }: CollectionFormProps) {
  const [categories, setCategories] = useState<CollectionCategory[]>([]);

  const isEdit = !!initialData;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting, },
  } = useForm<CollectionInput>({
    resolver: zodResolver(collectionSchema),

    defaultValues: {
      category_id: initialData?.category_id || "",
      title: initialData?.title || "",
      slug: initialData?.slug || "",
      sort_order: initialData?.sort_order || 1,
      is_active: initialData?.is_active ?? true,
    },
  });

  const isActive = watch("is_active");
  const selectedCategoryId = watch("category_id");

  useEffect(() => {
    runAction(() => getCategories()).then((result) => {
      if (result.ok) setCategories(result.data);
    });
  }, []);

  const onSubmit = async (values: CollectionInput) => {
    const result = await runAction(() =>
      saveCollection(initialData?.id ?? null, values)
    );

    if (!result.ok) return;

    if (!isEdit) reset();

    onSuccess?.();
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
    >
      <FieldSet className="space-y-4 gap-0">
        <FieldGroup>
          {/* Category */}
          <Field>
            <FieldLabel>
              Category
            </FieldLabel>

            <FieldContent>
              <Select
                value={selectedCategoryId}
                onValueChange={(value) =>
                  setValue("category_id", value, { shouldValidate: true })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>

                <SelectContent>
                  {categories.map(
                    (category) => (
                      <SelectItem
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>

              <FieldDescription className="!mt-0.5">
                Select parent category
              </FieldDescription>

              {errors.category_id && (
                <FieldError>
                  {errors.category_id.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {/* Title */}
          <Field>
            <FieldLabel>
              Title
            </FieldLabel>

            <FieldContent>
              <Input
                placeholder="Marvel Collection"
                {...register("title")}
                onChange={(e) => {
                  const value = e.target.value;
                  setValue("title", value);
                  setValue("slug", toSlug(value));
                }}
              />

              <FieldDescription className="!mt-0.5">
                Collection display title
              </FieldDescription>

              {errors.title && (
                <FieldError>
                  {errors.title.message}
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
                placeholder="marvel-collection"
                {...register("slug")}
              />

              <FieldDescription className="!mt-0.5">
                Used in URLs
              </FieldDescription>

              {errors.slug && (
                <FieldError>
                  {errors.slug.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {isEdit && (
            <>
              {/* Sort Order */}
              <Field>
                <FieldLabel>
                  Sort Order
                </FieldLabel>

                <FieldContent>
                  <Input
                    type="number"
                    {...register(
                      "sort_order"
                    )}
                  />

                  <FieldDescription className="!mt-0.5">
                    Lower numbers appear first
                  </FieldDescription>

                  {errors.sort_order && (
                    <FieldError>
                      {errors.sort_order.message}
                    </FieldError>
                  )}
                </FieldContent>
              </Field>
            </>
          )}

          {/* Active Status */}
          <FieldLabel htmlFor="is_active">
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>
                  Active Status
                </FieldTitle>

                <FieldDescription className="!mt-0.5">
                  Enable or disable this collection
                </FieldDescription>
              </FieldContent>

              <Switch
                id="is_active"
                checked={isActive}
                onCheckedChange={
                  (checked) => setValue("is_active", checked)
                }
              />
            </Field>
          </FieldLabel>
        </FieldGroup>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="rounded-xl">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />

                {isEdit ? "Updating..." : "Creating..."}
              </>
            ) : (
              <>
                {isEdit ? "Update Collection" : "Create Collection"}
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}