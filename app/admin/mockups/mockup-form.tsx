"use client";

import { useEffect, useRef, useState } from "react";

import Image from "next/image";

import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { z } from "zod";

import { Crosshair, Frame, Loader2, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSet, FieldTitle, } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import { toast } from "sonner";

import { Mockup } from "./page";
import { createMockup, updateMockup } from "./actions";
import { nameFromFile } from "./mockup-name";

import AreaEditor from "../featured-collections/area-editor";
import {
  centerArea,
  useImageSize,
  withAspect,
} from "../featured-collections/mockup-compose";
import { PosterArea } from "../featured-collections/type";

const ASPECT_PRESETS = [
  { label: "Free", value: null },
  { label: "A-size", value: 1 / Math.SQRT2 },
  { label: "2:3", value: 2 / 3 },
  { label: "3:4", value: 3 / 4 },
  { label: "4:5", value: 4 / 5 },
  { label: "1:1", value: 1 },
  { label: "3:2", value: 3 / 2 },
] as const;

const areaSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

const formSchema = z.object({
  // Empty is fine: the server names it from the file.
  name: z.string().trim().max(100, "Name is too long"),
  sort_order: z.coerce.number().int().min(1, "Must be 1 or more"),
  is_active: z.boolean(),
  poster_area: areaSchema.nullable(),
});

type FormValues = z.input<typeof formSchema>;

type MockupFormProps = {
  initialData?: Mockup;
  onSuccess?: (mockup: Mockup) => void;
};

export default function MockupForm({ initialData, onSuccess }: MockupFormProps) {
  const isEdit = !!initialData;

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  // The last name we filled in, so a new file can replace it but never
  // overwrite a name the admin typed.
  const autoNameRef = useRef("");

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData?.name || "",
      sort_order: initialData?.sort_order ?? 1,
      is_active: initialData?.is_active ?? true,
      poster_area: initialData?.poster_area ?? null,
    },
  });

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const imageUrl = previewUrl ?? initialData?.image_url ?? "";

  const posterArea = watch("poster_area");

  const imageSize = useImageSize(imageUrl);

  const [aspect, setAspect] = useState<number | null>(null);

  const setPosterArea = (area: PosterArea | null) =>
    setValue("poster_area", area, { shouldDirty: true });

  const isActive = watch("is_active");

  const pickFile = (picked: File | undefined) => {
    if (!picked) return;

    if (!picked.type.startsWith("image/")) {
      setFileError("Please choose an image file");
      return;
    }

    setFileError(null);
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));

    const currentName = getValues("name").trim();

    if (!currentName || currentName === autoNameRef.current) {
      const name = nameFromFile(picked.name);

      autoNameRef.current = name;
      setValue("name", name, { shouldValidate: true });
    }
  };

  const onSubmit = async (values: FormValues) => {
    if (!isEdit && !file) {
      setFileError("Please choose a mockup image");
      return;
    }

    const formData = new FormData();

    if (file) formData.append("file", file);

    formData.append("name", values.name);

    // Only send poster_area when there is something to save, so the form
    // keeps working before the poster_area column is added.
    if (values.poster_area || initialData?.poster_area) {
      formData.append(
        "poster_area",
        values.poster_area ? JSON.stringify(values.poster_area) : ""
      );
    }

    if (isEdit) {
      formData.append("sort_order", String(values.sort_order));
      formData.append("is_active", String(values.is_active));
    }

    const result = isEdit
      ? await updateMockup(initialData.id, formData)
      : await createMockup(formData);

    if (!result.ok) {
      toast.error(result.error);
      return;
    }

    onSuccess?.(result.mockup);

    toast.success(isEdit ? "Mockup updated successfully" : "Mockup created successfully");
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <FieldSet className="space-y-4 gap-0">
        <FieldGroup>
          {/* Image */}
          <Field>
            <FieldLabel>
              Mockup
            </FieldLabel>

            <FieldContent>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => pickFile(e.target.files?.[0])}
              />

              <FieldDescription className="!mt-0.5">
                {isEdit
                  ? "Choose a new image only to replace the current one"
                  : "Uploaded when you create the mockup (max 10 MB)"}
              </FieldDescription>

              {fileError && (
                <FieldError>
                  {fileError}
                </FieldError>
              )}
            </FieldContent>
          </Field>

          {/* Poster area */}
          {imageUrl && (
            <Field>
              <FieldLabel>
                Poster Area
              </FieldLabel>

              <FieldContent>
                {posterArea && imageSize ? (
                  <>
                    <div className="flex flex-wrap gap-1">
                      {ASPECT_PRESETS.map((preset) => (
                        <Button
                          key={preset.label}
                          type="button"
                          size="sm"
                          variant={aspect === preset.value ? "default" : "outline"}
                          onClick={() => {
                            setAspect(preset.value);

                            if (preset.value) {
                              setPosterArea(
                                withAspect(posterArea, imageSize, preset.value)
                              );
                            }
                          }}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </div>

                    <AreaEditor
                      imageUrl={imageUrl}
                      imageAlt="Mockup"
                      area={posterArea}
                      onChange={setPosterArea}
                      lockAspectRatio={aspect ?? false}
                      className="max-h-[50vh]"
                    >
                      <div className="flex h-full w-full items-center justify-center bg-blue-500/20 text-xs font-medium text-blue-900">
                        Poster
                      </div>
                    </AreaEditor>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPosterArea(centerArea(posterArea))}
                      >
                        <Crosshair className="h-4 w-4" />
                        Center
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAspect(null);
                          setPosterArea(null);
                        }}
                      >
                        <X className="h-4 w-4" />
                        Clear
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border bg-muted">
                      <Image
                        src={imageUrl}
                        alt="Preview"
                        fill
                        unoptimized={!!previewUrl}
                        className="object-contain"
                      />
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!imageSize}
                      onClick={() => {
                        setAspect(1 / Math.SQRT2);
                        setPosterArea(
                          withAspect(
                            { x: 0.3, y: 0.2, width: 0.4, height: 0.5 },
                            imageSize!,
                            1 / Math.SQRT2
                          )
                        );
                      }}
                    >
                      <Frame className="h-4 w-4" />
                      Mark poster area
                    </Button>
                  </div>
                )}

                <FieldDescription className="!mt-0.5">
                  Where posters go on this mockup. Set it once and every poster is placed here automatically. Leave it empty to auto-center.
                </FieldDescription>
              </FieldContent>
            </Field>
          )}

          {/* Name */}
          <Field>
            <FieldLabel>
              Mockup Name
            </FieldLabel>

            <FieldContent>
              <Input
                placeholder="Filled in from the file name"
                {...register("name")}
              />

              <FieldDescription className="!mt-0.5">
                Optional. Generated from the file name if left empty.
              </FieldDescription>

              {errors.name && (
                <FieldError>
                  {errors.name.message}
                </FieldError>
              )}
            </FieldContent>
          </Field>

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
                    {...register("sort_order")}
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

              {/* Active */}
              <FieldLabel htmlFor="is_active">
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>
                      Active Status
                    </FieldTitle>

                    <FieldDescription className="!mt-0.5">
                      Make this mockup available for use.
                    </FieldDescription>
                  </FieldContent>

                  <Switch
                    id="is_active"
                    checked={isActive}
                    onCheckedChange={(checked) => setValue("is_active", checked)}
                  />
                </Field>
              </FieldLabel>
            </>
          )}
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

                {isEdit ? "Update Mockup" : "Create Mockup"}
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}
