"use client";

import { zodResolver } from "@hookform/resolvers/zod";

import { useForm } from "react-hook-form";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { runAction } from "@/lib/actions/run-action";

import { CollectionCategory, saveCategory } from "../actions";
import { categorySchema, CategoryInput, toSlug } from "../schemas";

type CollectionCategoryFormProps = {
  initialData?: Pick<CollectionCategory, "id" | "name" | "slug"> &
    Partial<CollectionCategory>;

  onSuccess?: () => void;
};

export default function AddCollectionCategoryForm({ initialData, onSuccess, }: CollectionCategoryFormProps) {
  const isEdit = !!initialData;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: {
      errors,
      isSubmitting,
    },
    reset,
  } = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),

    defaultValues: {
      name: initialData?.name || "",
      slug: initialData?.slug || "",
      sort_order: initialData?.sort_order || 1,
      is_active: initialData?.is_active ?? true,
    },
  });

  const isActive = watch("is_active");

  const onSubmit = async (values: CategoryInput) => {
    const result = await runAction(() =>
      saveCategory(initialData?.id ?? null, values)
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
          {/* Name */}
          <Field>
            <FieldLabel>
              Category Name
            </FieldLabel>

            <FieldContent>
              <Input
                placeholder="Featured Universes"
                {...register("name")}
                onChange={(e) => {
                  const value = e.target.value;

                  setValue("name", value);

                  setValue("slug", toSlug(value));
                }}
              />

              <FieldDescription className="!mt-0.5">
                Category display name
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
                placeholder="featured-universes"
                {...register(
                  "slug"
                )}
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
                    Lower numbers
                    appear first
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

          {/* Active */}
          <FieldLabel htmlFor="is_active">
            <Field orientation="horizontal">
              <FieldContent>
                <FieldTitle>
                  Active Status
                </FieldTitle>

                <FieldDescription className="!mt-0.5">
                  Enable or
                  disable this
                  category
                </FieldDescription>
              </FieldContent>

              <Switch
                id="is_active"
                checked={
                  isActive
                }
                onCheckedChange={(
                  checked
                ) =>
                  setValue(
                    "is_active",
                    checked
                  )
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
                {isEdit ? "Update Category" : "Create Category"}
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}