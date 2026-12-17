"use client";

import { useEffect, useMemo, useState } from "react";

import Image from "next/image";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { z } from "zod";

import { Loader2, Upload, } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldTitle, } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import { toast } from "sonner";

import { IMAGE_ACCEPT, MAX_UPLOAD_MB, imageFileError } from "@/lib/upload-limits";
import { runAction } from "@/lib/actions/run-action";

import { createHeroSlide, updateHeroSlide } from "./actions";
import { HeroSlide } from "./page";

const formSchema = z.object({
  sort_order: z.coerce
    .number({ message: "Sort order must be a number" })
    .int("Sort order must be a whole number")
    .min(1, "Sort order must be 1 or more"),
  is_active: z.boolean(),
});

type FormValues = z.input<typeof formSchema>;

type HeroSlideFormProps = {
  initialData?: {
    id: string;
    image_url: string;
    sort_order: number;
    is_active: boolean;
  };
  onSuccess?: (slide: HeroSlide) => void;
};

export default function HeroSlideForm({ initialData, onSuccess }: HeroSlideFormProps) {
  const isEdit = !!initialData;

  // The chosen image stays in the browser until the form is saved, so
  // nothing is uploaded for a form that is then cancelled.
  const [file, setFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const imageUrl = preview ?? initialData?.image_url ?? "";

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sort_order: initialData?.sort_order ?? 1,
      is_active: initialData?.is_active ?? true,
    },
  });

  const isActive = watch("is_active");

  const chooseImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0];

    if (!chosen) return;

    const problem = imageFileError(chosen, false);

    if (problem) {
      toast.error(problem);
      e.target.value = "";
      return;
    }

    setFile(chosen);
    setImageError(null);
  };

  const onSubmit = async (values: FormValues) => {
    if (!isEdit && !file) {
      setImageError("Please choose an image for the slide.");
      return;
    }

    const formData = new FormData();

    if (file) formData.append("file", file);
    if (isEdit) formData.append("sort_order", String(values.sort_order));
    formData.append("is_active", String(values.is_active));

    const result = await runAction(() =>
      isEdit ? updateHeroSlide(initialData.id, formData) : createHeroSlide(formData)
    );

    if (result.ok) onSuccess?.(result.data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldSet className="space-y-4 gap-0">
        <FieldGroup>
          {/* Upload */}
          <Field>
            <FieldLabel>
              Hero Slide
            </FieldLabel>

            <FieldContent>
              <Input
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={chooseImage}
              />

              <FieldDescription className="!mt-0.5">
                {isEdit
                  ? `Choose a new image to replace the current one (up to ${MAX_UPLOAD_MB} MB)`
                  : `Hero slide image, up to ${MAX_UPLOAD_MB} MB`}
              </FieldDescription>

              {imageError && <FieldError>{imageError}</FieldError>}
            </FieldContent>
          </Field>

          {/* Preview */}
          {imageUrl && (
            <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border">
              <Image
                src={imageUrl}
                alt="Preview"
                fill
                className="object-cover"
              />
            </div>
          )}

          {isEdit && (
            <>
              {/* Sort */}
              <Field>
                <FieldLabel>
                  Sort Order
                </FieldLabel>

                <FieldContent>
                  <Input
                    type="number"
                    placeholder="1"
                    {...register(
                      "sort_order"
                    )}
                  />

                  <FieldDescription className="!mt-0.5">
                    Lower number appears first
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
            <Field
              orientation="horizontal"
            >
              <FieldContent>
                <FieldTitle>
                  Active Status
                </FieldTitle>

                <FieldDescription className="!mt-0.5">
                  Show this hero slide publicly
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
                <Upload className="mr-0.5 h-4 w-4" />

                {isEdit ? "Update Slide" : "Create Slide"}
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}