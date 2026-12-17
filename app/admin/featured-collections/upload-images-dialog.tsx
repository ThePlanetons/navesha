"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";

import { runAction } from "@/lib/actions/run-action";

import type { ImageEntity } from "./image-entity";
import { IMAGE_ACCEPT, IMAGE_UPLOAD_HINT, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/lib/upload-limits";

import { uploadImages } from "./upload-entity-images";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface UploadImagesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where the images go: a collection or a product. */
  entity: ImageEntity;
  entityId: string;
  onUploadComplete?: () => void;
}

export function UploadImagesDialog({
  open,
  onOpenChange,
  entity,
  entityId,
  onUploadComplete,
}: UploadImagesDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);


  // One preview URL per file, freed when the files change.
  const previews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files]
  );

  useEffect(() => {
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [previews]);

  const addFiles = (newFiles: FileList | File[]) => {
    const imageFiles = Array.from(newFiles).filter((file) =>
      file.type.startsWith("image/")
    );

    if (imageFiles.length === 0) {
      toast.error("Please choose image files (PNG, JPG or WebP).");
      return;
    }

    const tooLarge = imageFiles.filter((file) => file.size > MAX_UPLOAD_BYTES);

    if (tooLarge.length > 0) {
      toast.error(
        tooLarge.length === 1
          ? `"${tooLarge[0].name}" is larger than ${MAX_UPLOAD_MB} MB, so it was left out.`
          : `${tooLarge.length} images are larger than ${MAX_UPLOAD_MB} MB, so they were left out.`
      );
    }

    const accepted = imageFiles.filter((file) => file.size <= MAX_UPLOAD_BYTES);

    if (accepted.length > 0) setFiles((prev) => [...prev, ...accepted]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setUploading(true);

    const result = await runAction(() =>
      uploadImages(entity, entityId, files.map((file) => ({ file })))
    );

    setUploading(false);

    if (!result.ok) return;

    onUploadComplete?.();
    setFiles([]);
    onOpenChange(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();

    setDragging(false);

    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleClose = (value: boolean) => {
    if (uploading) return;

    if (!value) {
      setFiles([]);
    }

    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden p-0 sm:max-w-6xl gap-0 [&>button]:top-3 [&>button]:right-4">
        <DialogHeader className="shrink-0 px-4 py-3 text-left">
          <DialogTitle className="text-xl">
            Upload Images
          </DialogTitle>

          <DialogDescription>
            Upload one or more images for this {entity}.
          </DialogDescription>
        </DialogHeader>

        <Separator />

        <div className="flex-1 overflow-y-auto p-4">
          {files.length === 0 ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => {
                setDragging(false);
              }}
              onDrop={handleDrop}
              className={`flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${dragging
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/30"
                }`}
            >
              <UploadCloud className="mb-4 h-12 w-12 text-muted-foreground" />

              <p className="text-base font-medium">
                Drag & drop images here
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                or click to browse
              </p>

              <p className="mt-3 text-xs text-muted-foreground">
                {IMAGE_UPLOAD_HINT} each
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                hidden
                onChange={(e) => {
                  if (!e.target.files?.length) return;

                  addFiles(e.target.files);

                  e.target.value = "";
                }}
              />
            </div>
          ) : (
            <div className="space-y-5">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => {
                  setDragging(false);
                }}
                onDrop={handleDrop}
                className={`flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${dragging
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/30"
                  }`}
              >
                <ImagePlus className="mb-3 h-9 w-9 text-muted-foreground" />

                <p className="font-medium">
                  Drag & drop more images
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  or click to browse
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  multiple
                  hidden
                  onChange={(e) => {
                    if (!e.target.files?.length) return;

                    addFiles(e.target.files);

                    e.target.value = "";
                  }}
                />
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium">
                    Selected Images
                  </p>

                  <p className="text-sm text-muted-foreground">
                    {files.length}{" "}
                    {files.length === 1 ? "image" : "images"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                  {files.map((file, index) => (
                    <div
                      key={`${file.name}-${file.lastModified}-${index}`}
                      className="group relative overflow-hidden rounded-xl border bg-muted"
                    >
                      <div className="relative aspect-square w-full">
                        <Image
                          src={previews[index]}
                          alt={file.name}
                          fill
                          className="object-cover"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        disabled={uploading}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 shadow transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <X className="h-4 w-4" />
                      </button>

                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t px-6 py-4">
          <Button
            variant="outline"
            disabled={uploading}
            onClick={() => handleClose(false)}
          >
            Cancel
          </Button>

          <Button
            disabled={files.length === 0 || uploading}
            onClick={handleUpload}
          >
            {uploading
              ? "Uploading..."
              : `Upload ${files.length > 0 ? `(${files.length})` : ""}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}