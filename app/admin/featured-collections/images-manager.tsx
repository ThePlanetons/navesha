// images-manager.tsx

"use client";

import { useCallback, useEffect, useState } from "react";

import Image from "next/image";

import { zodResolver } from "@hookform/resolvers/zod";

import { useForm } from "react-hook-form";

import { z } from "zod";

import { ImageIcon, Loader2, Trash2 } from "lucide-react";

import { ConfirmDelete } from "@/components/confirm-delete";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";

import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { runAction } from "@/lib/actions/run-action";

import {
  deleteEntityImage,
  EntityImage,
  getEntityImages,
  updateEntityImage,
} from "./image-actions";
import type { ImageEntity, ImageRole } from "./image-entity";
import MockupSelectorDialog from "./mockup-selector-dialog";
import { Mockup } from "./type";
import { UploadImagesDialog } from "./upload-images-dialog";

type ImagesManagerProps = {
  entity: ImageEntity;
  entityId: string;
  title: string;
};

const formSchema = z.object({
  image_role: z.enum([
    "thumbnail",
    "gallery",
    "zoom",
  ]),

  sort_order: z.coerce
    .number()
    .int("Sort order must be a whole number")
    .min(1, "Sort order must be 1 or more"),
});

type FormValues = z.input<typeof formSchema>;

type ImageUpdateFormProps = {
  entity: ImageEntity;

  image: EntityImage;

  onSuccess?: () => void;
};

function ImageUpdateForm({
  entity,
  image,
  onSuccess,
}: ImageUpdateFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),

    defaultValues: {
      image_role: image.image_role,
      sort_order: image.sort_order,
    },
  });

  const onSubmit = async (values: FormValues) => {
    const result = await runAction(() =>
      updateEntityImage(entity, image.id, values)
    );

    if (result.ok) onSuccess?.();
  };

  const handleDelete = async () => {
    const result = await runAction(() => deleteEntityImage(entity, image.id));

    if (result.ok) onSuccess?.();

    return result.ok;
  };

  return (
    <form
      onSubmit={handleSubmit(
        onSubmit
      )}
      className="space-y-4"
    >
      <FieldSet className="space-y-4 gap-0">
        <FieldGroup>
          {/* Image Role */}
          <Field>
            <FieldLabel>
              Image Role
            </FieldLabel>

            <FieldContent>
              <Select
                value={watch(
                  "image_role"
                )}
                onValueChange={(
                  value
                ) =>
                  setValue(
                    "image_role",
                    value as ImageRole
                  )
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select image role" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="thumbnail">
                    Thumbnail
                  </SelectItem>

                  <SelectItem value="gallery">
                    Gallery
                  </SelectItem>

                  <SelectItem value="zoom">
                    Zoom
                  </SelectItem>
                </SelectContent>
              </Select>

              <FieldDescription className="!mt-0.5">
                Select how this
                image is used
              </FieldDescription>

              {errors.image_role && (
                <FieldError>
                  {
                    errors
                      .image_role
                      .message
                  }
                </FieldError>
              )}
            </FieldContent>
          </Field>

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
                  {
                    errors.sort_order.message
                  }
                </FieldError>
              )}
            </FieldContent>
          </Field>
        </FieldGroup>

        <div className="flex items-center justify-between">
          {/* Delete */}
          <ConfirmDelete title="Delete this image?" onConfirm={handleDelete}>
            <Button
              type="button"
              size="icon"
              variant="destructive"
              className="rounded-xl"
              title="Delete image"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </ConfirmDelete>

          {/* Update */}
          <Button
            type="submit"
            disabled={
              isSubmitting
            }
            className="rounded-xl"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />

                Updating...
              </>
            ) : (
              <>
                Update Image
              </>
            )}
          </Button>
        </div>
      </FieldSet>
    </form>
  );
}

export default function ImagesManager({
  entity,
  entityId,
  title,
}: ImagesManagerProps) {
  const [images, setImages] = useState<EntityImage[]>([]);
  const [mockups, setMockups] = useState<Mockup[]>([]);

  const [loading, setLoading] = useState(true);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);

  // First load brings the mockups along, in the same call.
  const fetchImages = useCallback(
    async (withMockups = false) => {
      const result = await runAction(() =>
        getEntityImages(entity, entityId, withMockups)
      );

      if (result.ok) {
        setImages(result.data.images);
        if (result.data.mockups) setMockups(result.data.mockups);
      }

      setLoading(false);
    },
    [entity, entityId]
  );

  useEffect(() => {
    fetchImages(true);
  }, [fetchImages]);

  const refresh = () => fetchImages();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">
            {title}
          </h2>

          <p className="text-muted-foreground text-sm">
            Manage images
          </p>
        </div>

        <div className="flex gap-3">
          <Button onClick={() => setUploadOpen(true)}>
            Upload Images
          </Button>

          <Button onClick={() => setSelectorOpen(true)}>
            Create with Mockup
          </Button>
        </div>

        <UploadImagesDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          entity={entity}
          entityId={entityId}
          onUploadComplete={refresh}
        />

        <MockupSelectorDialog
          open={selectorOpen}
          onOpenChange={setSelectorOpen}
          mockups={mockups}
          entity={entity}
          entityId={entityId}
          existingImages={images}
          onComplete={refresh}
        />
      </div>

      {/* Content */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Loading */}
        {loading && Array.from({ length: 4 }).map((_, index) => (
          <Card
            key={`loading-${index}`}
            className="overflow-hidden rounded-3xl py-0 gap-0 border-dashed"
          >
            <div className="h-64 animate-pulse bg-muted" />

            <CardContent className="space-y-3 p-4">
              <div className="h-5 w-full animate-pulse rounded bg-muted" />

              <div className="h-10 w-full animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}

        {/* Images */}
        {!loading && images.map((image) => (
          <Card
            key={image.id}
            className="overflow-hidden rounded-3xl py-0 gap-0 border-dashed"
          >
            <div className="relative h-64 bg-muted">
              <Image
                src={image.image_url}
                alt="Image"
                fill
                className="object-cover"
              />

              <div className="absolute left-4 top-4">
                <Badge className="rounded-full capitalize">
                  {image.image_role}
                </Badge>
              </div>

              <div className="absolute right-4 top-4">
                <Badge
                  variant="secondary"
                  className="rounded-full border bg-white text-black hover:bg-white"
                >
                  #{image.sort_order}
                </Badge>
              </div>
            </div>

            <CardContent className="p-4">
              <ImageUpdateForm
                entity={entity}
                image={image}
                onSuccess={refresh}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty */}
      {!loading && images.length === 0 && (
        <Card className="rounded-3xl py-0 gap-0 border-dashed">
          <CardContent className="flex flex-col items-center justify-center space-y-6 p-10 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-muted">
              <ImageIcon className="text-muted-foreground h-10 w-10" />
            </div>

            <div className="space-y-2">
              <h2 className="text-2xl font-semibold">
                No Images
              </h2>

              <p className="text-muted-foreground text-sm">
                Upload images to get started.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}