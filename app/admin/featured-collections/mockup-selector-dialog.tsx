"use client";

import Image from "next/image";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  Copy,
  ImagePlus,
  Loader2,
  Move,
  RotateCcw,
  UploadCloud,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { Slider } from "@/components/ui/slider";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

import { toast } from "sonner";

import {
  GESTURES,
  hasTrim,
  InspectorSection,
  PlacementPanel,
  Stat,
} from "./adjust-inspector";
import AreaEditor from "./area-editor";
import {
  areaAspect,
  autoArea,
  centerArea,
  posterBox,
  trimmedAspect,
  composeMockup,
  Crop,
  DEFAULT_CROP,
  FitMode,
  imageSignature,
  loadImage,
  SIGNATURE_MATCH,
  signatureDistance,
  MAX_ZOOM,
  MIN_ZOOM,
  Size,
} from "./mockup-compose";
import PosterLayer from "./poster-layer";
import { uploadEntityImages } from "./upload-entity-images";
import { Mockup, PosterArea } from "./type";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mockups: Mockup[];
  entityId: string;
  entityKey: "collection_id" | "product_id";
  createUrl: string;
  uploadUrl: string;
  updateBaseUrl: string;
  deleteBaseUrl: string;
  /** Images the collection/product already has. */
  existingImages: ExistingImage[];
  onComplete?: () => void;
};

type ExistingImage = {
  id: string;
  image_url: string;
  image_role: string;
  sort_order: number;
  mockup_id?: string | null;
};

type Poster = Size & { url: string; name: string };

type Step = "mockups" | "adjust";

/** Width of the adjust view's inspector (w-80) plus the dialog's margins. */
const INSPECTOR_WIDTH = 320;
const DIALOG_MARGIN = 32;

/**
 * The largest size that shows the whole mockup beside the inspector, so
 * the dialog hugs it with no empty space, whatever its shape.
 */
const stageSize = (mockup: Size, viewport: Size) => {
  const maxWidth = viewport.width - DIALOG_MARGIN - INSPECTOR_WIDTH;
  const maxHeight = Math.min(viewport.height * 0.9, 960);
  const scale = Math.min(maxWidth / mockup.width, maxHeight / mockup.height);

  return {
    width: Math.max(1, Math.floor(mockup.width * scale)),
    height: Math.max(1, Math.floor(mockup.height * scale)),
  };
};

/** Removes one key from a per-mockup record. */
const without = <T,>(record: Record<string, T>, id: string) => {
  const next = { ...record };
  delete next[id];
  return next;
};

export default function MockupSelectorDialog({
  open,
  onOpenChange,
  mockups,
  entityId,
  entityKey,
  createUrl,
  uploadUrl,
  updateBaseUrl,
  deleteBaseUrl,
  existingImages,
  onComplete,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Which mockup the file picker is for; null = fill empty mockups in order.
  const pickTargetRef = useRef<string | null>(null);

  // Every object URL made in this session, revoked on close.
  const urlsRef = useRef<string[]>([]);

  const requestedSizesRef = useRef(new Set<string>());

  const [step, setStep] = useState<Step>("mockups");

  // One poster per mockup.
  const [posters, setPosters] = useState<Record<string, Poster>>({});
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const [fit, setFit] = useState<FitMode>("cover");
  const [overrides, setOverrides] = useState<Record<string, PosterArea>>({});
  const [crops, setCrops] = useState<Record<string, Crop>>({});
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  // Position and crop on entering the adjust view, restored if it is
  // closed without Done.
  const adjustStartRef = useRef<{ area?: PosterArea; crop?: Crop }>({});

  // The adjust view sizes the mockup to the window, so it is tracked.
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!open) return;

    const update = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight });

    update();
    window.addEventListener("resize", update);

    return () => window.removeEventListener("resize", update);
  }, [open]);

  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const [progress, setProgress] = useState<string | null>(null);

  const usable = useMemo(
    () =>
      mockups.filter((m) => m.is_active !== false && m.image_exists !== false),
    [mockups]
  );

  // Mockups found for older images that were saved without one
  // (image id -> mockup id).
  const [detectedLinks, setDetectedLinks] = useState<Record<string, string>>({});
  const detectedRef = useRef(new Set<string>());

  const mockupIdOf = (image: ExistingImage) =>
    image.mockup_id ?? detectedLinks[image.id] ?? null;

  // The image each mockup already produced for this collection/product.
  const existingByMockup = useMemo(() => {
    const map: Record<string, ExistingImage> = {};

    for (const image of existingImages) {
      const mockupId = image.mockup_id ?? detectedLinks[image.id];

      if (mockupId && !map[mockupId]) map[mockupId] = image;
    }

    return map;
  }, [existingImages, detectedLinks]);

  // Images not shown on a mockup card (plain uploads, or a second image
  // from the same mockup).
  const otherImages = existingImages.filter((image) => {
    const mockupId = mockupIdOf(image);

    return !mockupId || existingByMockup[mockupId]?.id !== image.id;
  });

  // Older images have no mockup_id: find their mockup by comparing the
  // pictures (a generated image is its mockup photo with a poster on top),
  // then save the link so this only happens once.
  useEffect(() => {
    if (!open || usable.length === 0) return;

    const unlinked = existingImages.filter(
      (image) => !image.mockup_id && !detectedRef.current.has(image.id)
    );

    if (unlinked.length === 0) return;

    unlinked.forEach((image) => detectedRef.current.add(image.id));

    (async () => {
      const mockupSignatures = await Promise.all(
        usable.map((m) => imageSignature(m.image_url).catch(() => null))
      );

      const found: Record<string, string> = {};
      const taken = new Set(
        existingImages.map((image) => image.mockup_id).filter(Boolean)
      );

      for (const image of unlinked) {
        const signature = await imageSignature(image.image_url).catch(
          () => null
        );

        if (!signature) continue;

        let best: { id: string; distance: number } | null = null;

        usable.forEach((mockup, i) => {
          const mockupSignature = mockupSignatures[i];

          if (!mockupSignature || taken.has(mockup.id)) return;

          const distance = signatureDistance(signature, mockupSignature);

          if (distance < SIGNATURE_MATCH && (!best || distance < best.distance)) {
            best = { id: mockup.id, distance };
          }
        });

        if (best) {
          const mockupId = (best as { id: string }).id;

          found[image.id] = mockupId;
          taken.add(mockupId);

          // Save it; if the mockup_id column is not there yet, the link
          // still works for this session.
          fetch(`${updateBaseUrl}/${image.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image_role: image.image_role,
              sort_order: image.sort_order,
              mockup_id: mockupId,
            }),
          }).catch(() => {});
        }
      }

      // Kept even if the effect re-runs meanwhile: these images are marked
      // as checked and will not be looked at again.
      if (Object.keys(found).length > 0) {
        setDetectedLinks((prev) => ({ ...prev, ...found }));
      }
    })();
  }, [open, usable, existingImages, updateBaseUrl]);

  const usedCount = usable.filter((m) => existingByMockup[m.id]).length;

  // Mockup sizes are needed to place posters that have no saved area.
  useEffect(() => {
    if (!open) return;

    usable
      .filter((m) => !requestedSizesRef.current.has(m.id))
      .forEach((m) => {
        requestedSizesRef.current.add(m.id);

        loadImage(m.image_url)
          .then((img) =>
            setSizes((prev) => ({
              ...prev,
              [m.id]: { width: img.naturalWidth, height: img.naturalHeight },
            }))
          )
          .catch(() => requestedSizesRef.current.delete(m.id));
      });
  }, [open, usable]);

  const reset = () => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    urlsRef.current = [];

    setStep("mockups");
    setPosters({});
    setFit("cover");
    setOverrides({});
    setCrops({});
    setAdjustingId(null);
  };

  const backToMockups = () => {
    setAdjustingId(null);
    setStep("mockups");
  };

  const handleOpenChange = (value: boolean) => {
    if (progress) return;

    // In the adjust view, closing (X / Escape) discards the changes made
    // there and only steps back to the grid. Done keeps them.
    if (!value && step === "adjust") {
      if (adjustingId) {
        const { area, crop } = adjustStartRef.current;
        const id = adjustingId;

        setOverrides((prev) => (area ? { ...prev, [id]: area } : without(prev, id)));
        setCrops((prev) => (crop ? { ...prev, [id]: crop } : without(prev, id)));
      }

      backToMockups();
      return;
    }

    if (!value) reset();

    onOpenChange(value);
  };

  const readPoster = async (file: File): Promise<Poster | null> => {
    if (!file.type.startsWith("image/")) {
      toast.error(`${file.name} is not an image`);
      return null;
    }

    const url = URL.createObjectURL(file);

    try {
      const img = await loadImage(url);

      urlsRef.current.push(url);

      return {
        url,
        name: file.name,
        width: img.naturalWidth,
        height: img.naturalHeight,
      };
    } catch {
      URL.revokeObjectURL(url);
      toast.error(`Could not read ${file.name}`);
      return null;
    }
  };

  /** A new poster on a mockup starts from that mockup's default placement. */
  const setPoster = (mockupId: string, poster: Poster) => {
    setPosters((prev) => ({ ...prev, [mockupId]: poster }));
    setOverrides((prev) => without(prev, mockupId));
    setCrops((prev) => without(prev, mockupId));
  };

  const removePoster = (mockupId: string) => {
    setPosters((prev) => without(prev, mockupId));
    setOverrides((prev) => without(prev, mockupId));
    setCrops((prev) => without(prev, mockupId));
  };

  /**
   * One file onto a mockup sets its poster (on a used mockup, the new image
   * will replace the current one). Several files, or files dropped outside
   * a card, fill the unused mockups that have no poster yet, in order,
   * starting at that card.
   */
  const addFiles = async (files: File[], targetId: string | null) => {
    const read = (await Promise.all(files.map(readPoster))).filter(
      (p): p is Poster => !!p
    );

    if (read.length === 0) return;

    if (targetId && read.length === 1) {
      setPoster(targetId, read[0]);
      return;
    }

    const start = targetId ? usable.findIndex((m) => m.id === targetId) : 0;
    const ordered = [...usable.slice(start), ...usable.slice(0, start)];

    const slots = ordered.filter(
      (m) =>
        m.id === targetId || (!posters[m.id] && !existingByMockup[m.id])
    );

    read.slice(0, slots.length).forEach((poster, i) => {
      setPoster(slots[i].id, poster);
    });

    if (read.length > slots.length) {
      toast.info(
        `${read.length - slots.length} poster(s) skipped: no unused mockups left. Drop a poster on a used mockup to replace its image.`
      );
    }
  };

  const openPicker = (targetId: string | null) => {
    pickTargetRef.current = targetId;
    fileInputRef.current?.click();
  };

  /** Puts this mockup's poster on every unused mockup that has none. */
  const applyToRest = (mockupId: string) => {
    const poster = posters[mockupId];

    if (!poster) return;

    usable
      .filter((m) => !posters[m.id] && !existingByMockup[m.id])
      .forEach((m) => setPoster(m.id, poster));
  };

  const canApplyToRest = usable.some(
    (m) => !posters[m.id] && !existingByMockup[m.id]
  );

  const areaFor = (mockup: Mockup): PosterArea | null => {
    if (overrides[mockup.id]) return overrides[mockup.id];
    if (mockup.poster_area) return mockup.poster_area;

    const size = sizes[mockup.id];
    const poster = posters[mockup.id];

    if (!size || !poster) return null;

    // No saved area: size it to the poster as trimmed.
    return autoArea(
      size,
      trimmedAspect(poster.width / poster.height, crops[mockup.id] ?? DEFAULT_CROP)
    );
  };

  const chosen = usable.filter((m) => posters[m.id]);

  const handleGenerate = async () => {
    if (chosen.length === 0) return;

    try {
      const posterImages = new Map<string, HTMLImageElement>();
      const files: File[] = [];

      for (const [index, mockup] of chosen.entries()) {
        setProgress(`Creating ${index + 1} of ${chosen.length}...`);

        const poster = posters[mockup.id];

        if (!posterImages.has(poster.url)) {
          posterImages.set(poster.url, await loadImage(poster.url));
        }

        const mockupImg = await loadImage(mockup.image_url);
        const area =
          areaFor(mockup) ??
          autoArea(
            { width: mockupImg.naturalWidth, height: mockupImg.naturalHeight },
            trimmedAspect(
              poster.width / poster.height,
              crops[mockup.id] ?? DEFAULT_CROP
            )
          );

        const blob = await composeMockup(
          mockupImg,
          posterImages.get(poster.url)!,
          area,
          fit,
          crops[mockup.id] ?? DEFAULT_CROP
        );

        files.push(
          new File([blob], `mockup-${Date.now()}-${index}.jpg`, {
            type: "image/jpeg",
          })
        );
      }

      setProgress("Uploading...");

      const createdIds = await uploadEntityImages(
        files,
        { entityId, entityKey, uploadUrl, createUrl },
        chosen.map((m) => m.id)
      );

      // A new image for an already-used mockup replaces the old one and
      // takes over its role and position.
      const replaced = chosen
        .map((mockup, index) => ({
          old: existingByMockup[mockup.id],
          newId: createdIds[index],
        }))
        .filter(
          (r): r is { old: ExistingImage; newId: string } =>
            !!r.old && !!r.newId
        );

      if (replaced.length > 0) {
        setProgress("Replacing old images...");

        for (const { old, newId } of replaced) {
          const deleteResponse = await fetch(`${deleteBaseUrl}/${old.id}`, {
            method: "DELETE",
          });

          if (!deleteResponse.ok) continue;

          await fetch(`${updateBaseUrl}/${newId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image_role: old.image_role,
              sort_order: old.sort_order,
            }),
          });
        }
      }

      const added = files.length - replaced.length;

      toast.success(
        [
          added > 0 && `${added} ${added === 1 ? "image" : "images"} added`,
          replaced.length > 0 &&
            `${replaced.length} ${replaced.length === 1 ? "image" : "images"} replaced`,
        ]
          .filter(Boolean)
          .join(", ")
      );

      onComplete?.();

      setProgress(null);
      reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong"
      );
    } finally {
      setProgress(null);
    }
  };

  const adjusting = usable.find((m) => m.id === adjustingId);
  const adjustingPoster = adjusting ? posters[adjusting.id] : undefined;
  const adjustingArea = adjusting ? areaFor(adjusting) : null;
  const adjustingSize = adjusting ? sizes[adjusting.id] : undefined;
  const adjustingCrop = adjusting
    ? crops[adjusting.id] ?? DEFAULT_CROP
    : DEFAULT_CROP;

  const setAdjustingCrop = (crop: Crop) => {
    if (!adjusting) return;

    setCrops((prev) => ({ ...prev, [adjusting.id]: crop }));

    // Trimming an edge removes that strip from the poster on the wall and
    // leaves the other edges where they are. A mockup's saved poster area
    // (a frame on the wall) keeps its size instead; the poster fills it.
    const old = adjustingCrop;
    const trimChanged =
      crop.left !== old.left ||
      crop.right !== old.right ||
      crop.top !== old.top ||
      crop.bottom !== old.bottom;

    const keepsSavedArea = adjusting.poster_area && !overrides[adjusting.id];

    if (!trimChanged || keepsSavedArea || !adjustingArea || !adjustingSize || !adjustingPoster) {
      return;
    }

    const box = posterBox(
      areaAspect(adjustingArea, adjustingSize),
      adjustingPoster.width / adjustingPoster.height,
      fit,
      old
    );

    // The whole poster's size, in mockup fractions.
    const fullWidth = (box.width * adjustingArea.width) / (1 - old.left - old.right);
    const fullHeight = (box.height * adjustingArea.height) / (1 - old.top - old.bottom);

    const dLeft = (crop.left - old.left) * fullWidth;
    const dRight = (crop.right - old.right) * fullWidth;
    const dTop = (crop.top - old.top) * fullHeight;
    const dBottom = (crop.bottom - old.bottom) * fullHeight;

    setOverrides((prev) => ({
      ...prev,
      [adjusting.id]: {
        x: adjustingArea.x + dLeft,
        y: adjustingArea.y + dTop,
        width: adjustingArea.width - dLeft - dRight,
        height: adjustingArea.height - dTop - dBottom,
      },
    }));
  };

  const posterLayer = (
    poster: Poster,
    area: PosterArea,
    size: Size,
    crop: Crop,
    onCropChange?: (crop: Crop) => void
  ) => (
    <PosterLayer
      src={poster.url}
      areaAspect={areaAspect(area, size)}
      posterAspect={poster.width / poster.height}
      fit={fit}
      crop={crop}
      onCropChange={onCropChange}
    />
  );

  const dropProps = (targetId: string | null) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDropTarget(targetId ?? "all");
    },
    onDragLeave: (e: React.DragEvent) => {
      e.stopPropagation();
      setDropTarget(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDropTarget(null);
      addFiles(Array.from(e.dataTransfer.files ?? []), targetId);
    },
  });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={`flex max-h-[92vh] flex-col overflow-hidden p-0 gap-0 [&>button]:top-3 [&>button]:right-4 ${
          // The adjust view hugs the mockup: no empty space around it.
          step === "adjust" ? "sm:max-w-fit" : "sm:max-w-6xl"
        }`}
        onInteractOutside={(e) => {
          // A stray click outside should not throw away the posters added
          // so far; the X button still closes.
          if (step === "adjust" || chosen.length > 0) e.preventDefault();
        }}
      >
        {step === "mockups" && (
          <>
            <DialogHeader className="shrink-0 px-4 py-3 text-left">
              <DialogTitle className="text-xl">Create with Mockup</DialogTitle>

              <DialogDescription>
                Add a poster to each mockup: drop it on the card, or drop
                several to fill the mockups in order.
              </DialogDescription>
            </DialogHeader>

            <Separator />
          </>
        )}

        <input
          ref={fileInputRef}
          hidden
          multiple
          type="file"
          accept="image/*"
          onChange={(e) => {
            addFiles(Array.from(e.target.files ?? []), pickTargetRef.current);
            e.target.value = "";
          }}
        />

        <div
          className={step === "adjust" ? "flex min-h-0 flex-1" : "flex-1 overflow-y-auto p-4"}
          {...(step === "mockups" ? dropProps(null) : {})}
        >
          {step === "mockups" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-lg border p-1">
                  <Button
                    size="sm"
                    variant={fit === "cover" ? "default" : "ghost"}
                    onClick={() => setFit("cover")}
                  >
                    Fill area
                  </Button>

                  <Button
                    size="sm"
                    variant={fit === "contain" ? "default" : "ghost"}
                    onClick={() => setFit("contain")}
                  >
                    Fit whole poster
                  </Button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">
                    {usedCount > 0 && `${usedCount} in use · `}
                    {chosen.length} new {chosen.length === 1 ? "poster" : "posters"}
                  </span>

                  <Button size="sm" variant="outline" onClick={() => openPicker(null)}>
                    <UploadCloud className="h-4 w-4" />
                    Add posters
                  </Button>
                </div>
              </div>

              {usable.length === 0 && (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  No active mockups yet. Add one under Admin → Mockups.
                </p>
              )}

              {otherImages.length > 0 && (
                <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
                  <div className="flex shrink-0 -space-x-3">
                    {otherImages.slice(0, 5).map((image) => (
                      <div
                        key={image.id}
                        className="relative h-12 w-12 overflow-hidden rounded-lg border-2 border-background bg-muted"
                      >
                        <Image
                          fill
                          src={image.image_url}
                          alt="Existing image"
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>

                  <p className="text-sm text-muted-foreground">
                    {otherImages.length} other{" "}
                    {otherImages.length === 1 ? "image was" : "images were"} not
                    made from the mockups below (uploaded directly, or from a
                    removed mockup). {otherImages.length === 1 ? "It stays" : "They stay"} as is.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
                {usable.map((mockup) => {
                  const size = sizes[mockup.id];
                  const poster = posters[mockup.id];
                  const area = areaFor(mockup);
                  const isDropTarget = dropTarget === mockup.id;
                  const existing = existingByMockup[mockup.id];

                  return (
                    <div
                      key={mockup.id}
                      {...dropProps(mockup.id)}
                      className={`overflow-hidden rounded-xl border transition ${isDropTarget
                        ? "border-primary ring-2 ring-primary"
                        : poster
                          ? "border-primary/60"
                          : existing
                            ? "border-gray-300"
                            : "border-dashed border-gray-300"
                        }`}
                    >
                      <div
                        className="relative block w-full bg-muted"
                        style={{
                          aspectRatio: size
                            ? `${size.width} / ${size.height}`
                            : "3 / 4",
                        }}
                      >
                        <Image
                          fill
                          src={!poster && existing ? existing.image_url : mockup.image_url}
                          alt={mockup.name}
                          sizes="300px"
                          className={`object-cover ${poster || existing ? "" : "opacity-60"}`}
                        />

                        {(existing || poster) && (
                          <div className="absolute left-2 top-2 z-10">
                            <Badge
                              variant={poster ? "default" : "secondary"}
                              className="rounded-full shadow"
                            >
                              {poster
                                ? existing
                                  ? "Will replace"
                                  : "New"
                                : "In use"}
                            </Badge>
                          </div>
                        )}

                        {poster && area && size && (
                          <div
                            className="absolute overflow-hidden"
                            style={{
                              left: `${area.x * 100}%`,
                              top: `${area.y * 100}%`,
                              width: `${area.width * 100}%`,
                              height: `${area.height * 100}%`,
                            }}
                          >
                            {posterLayer(
                              poster,
                              area,
                              size,
                              crops[mockup.id] ?? DEFAULT_CROP
                            )}
                          </div>
                        )}

                        {!poster && !existing && (
                          <button
                            type="button"
                            onClick={() => openPicker(mockup.id)}
                            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm font-medium text-foreground/80 transition hover:bg-background/30"
                          >
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-background/90 shadow">
                              <ImagePlus className="h-5 w-5" />
                            </span>
                            {isDropTarget ? "Drop poster here" : "Add poster"}
                          </button>
                        )}

                        {/* Used mockup: the current image, replaceable on hover. */}
                        {!poster && existing && (
                          <button
                            type="button"
                            onClick={() => openPicker(mockup.id)}
                            className={`absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/60 text-sm font-medium transition ${isDropTarget ? "opacity-100" : "opacity-0 hover:opacity-100"}`}
                          >
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-background shadow">
                              <ImagePlus className="h-5 w-5" />
                            </span>
                            {isDropTarget ? "Drop to replace" : "Replace with new poster"}
                          </button>
                        )}

                        {poster && (
                          <button
                            type="button"
                            title="Remove poster"
                            onClick={() => removePoster(mockup.id)}
                            className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-background/90 shadow transition hover:bg-background"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1 p-2 pl-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {mockup.name}
                          </p>

                          {poster ? (
                            overrides[mockup.id] || crops[mockup.id] ? (
                              <Badge variant="secondary" className="mt-1">
                                Adjusted
                              </Badge>
                            ) : (
                              <p className="truncate text-xs text-muted-foreground">
                                {poster.name}
                              </p>
                            )
                          ) : existing ? (
                            <p className="text-xs text-muted-foreground">
                              Already added: kept as is
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              Skipped: no poster
                            </p>
                          )}
                        </div>

                        {poster && (
                          <div className="flex shrink-0">
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Replace poster"
                              onClick={() => openPicker(mockup.id)}
                            >
                              <ImagePlus className="h-4 w-4" />
                            </Button>

                            {canApplyToRest && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Use this poster on the unused mockups"
                                onClick={() => applyToRest(mockup.id)}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                            )}

                            <Button
                              size="icon"
                              variant="ghost"
                              title="Adjust position and crop"
                              disabled={!area || !size}
                              onClick={() => {
                                adjustStartRef.current = {
                                  area: overrides[mockup.id],
                                  crop: crops[mockup.id],
                                };
                                setAdjustingId(mockup.id);
                                setStep("adjust");
                              }}
                            >
                              <Move className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Fine-tune one mockup */}
          {step === "adjust" &&
            adjusting &&
            adjustingPoster &&
            adjustingArea &&
            adjustingSize && (
              <>
                {/* Stage: the mockup, edge to edge */}
                <div className="shrink-0">
                  <AreaEditor
                    imageUrl={adjusting.image_url}
                    imageAlt={adjusting.name}
                    area={adjustingArea}
                    lockAspectRatio
                    cornersOnly
                    moveHandle
                    bare
                    className="max-w-none"
                    imageSize={stageSize(adjustingSize, viewport)}
                    onChange={(area) =>
                      setOverrides((prev) => ({ ...prev, [adjusting.id]: area }))
                    }
                  >
                    {posterLayer(
                      adjustingPoster,
                      adjustingArea,
                      adjustingSize,
                      adjustingCrop,
                      setAdjustingCrop
                    )}
                  </AreaEditor>
                </div>

                {/* Inspector */}
                {/* Out of the flow (absolute), so the mockup alone sets the
                    height; the inspector scrolls if it needs more. */}
                <div className="relative w-80 shrink-0">
                <aside className="absolute inset-0 flex flex-col border-l bg-muted/20">
                  <div className="px-5 pt-5 pb-4 pr-12">
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                      Adjust poster
                    </p>
                    <DialogTitle className="mt-1 text-lg leading-snug">
                      {adjusting.name}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Position, resize, trim and zoom the poster on this mockup.
                    </DialogDescription>
                  </div>

                  <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-5">
                    <PlacementPanel
                      area={adjustingArea}
                      mockupAspect={adjustingSize.width / adjustingSize.height}
                      onCenter={() =>
                        setOverrides((prev) => ({
                          ...prev,
                          [adjusting.id]: centerArea(adjustingArea),
                        }))
                      }
                    />

                    <InspectorSection title="Zoom">
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          title="Zoom out"
                          disabled={adjustingCrop.zoom <= MIN_ZOOM}
                          onClick={() =>
                            setAdjustingCrop({
                              ...adjustingCrop,
                              zoom: Math.max(MIN_ZOOM, adjustingCrop.zoom / 1.2),
                            })
                          }
                        >
                          <ZoomOut className="h-4 w-4" />
                        </Button>

                        <Slider
                          aria-label="Zoom"
                          min={MIN_ZOOM}
                          max={MAX_ZOOM}
                          step={0.01}
                          value={[adjustingCrop.zoom]}
                          onValueChange={([zoom]) =>
                            setAdjustingCrop({ ...adjustingCrop, zoom })
                          }
                          className="flex-1"
                        />

                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-8"
                          title="Zoom in"
                          disabled={adjustingCrop.zoom >= MAX_ZOOM}
                          onClick={() =>
                            setAdjustingCrop({
                              ...adjustingCrop,
                              zoom: Math.min(MAX_ZOOM, adjustingCrop.zoom * 1.2),
                            })
                          }
                        >
                          <ZoomIn className="h-4 w-4" />
                        </Button>

                        <span className="w-11 text-right text-sm font-medium tabular-nums">
                          {Math.round(adjustingCrop.zoom * 100)}%
                        </span>
                      </div>
                    </InspectorSection>

                    <InspectorSection
                      title="Trim"
                      action={
                        hasTrim(adjustingCrop) && (
                          <button
                            type="button"
                            className="text-xs font-medium text-primary hover:underline underline-offset-4"
                            onClick={() =>
                              setAdjustingCrop({
                                ...adjustingCrop,
                                left: 0,
                                right: 0,
                                top: 0,
                                bottom: 0,
                              })
                            }
                          >
                            Clear
                          </button>
                        )
                      }
                    >
                      <div className="grid grid-cols-4 gap-1.5">
                        {(["left", "right", "top", "bottom"] as const).map((edge) => (
                          <Stat
                            key={edge}
                            label={edge[0].toUpperCase() + edge.slice(1)}
                            value={adjustingCrop[edge]}
                            highlight={adjustingCrop[edge] > 0}
                          />
                        ))}
                      </div>
                    </InspectorSection>

                    <InspectorSection title="Gestures">
                      <ul className="space-y-2 text-sm">
                        {GESTURES.map(({ icon: Icon, action, result }) => (
                          <li key={action} className="flex items-center gap-3">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background shadow-xs">
                              <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                            </span>
                            <span className="font-medium">{action}</span>
                            <span className="ml-auto text-muted-foreground">{result}</span>
                          </li>
                        ))}
                      </ul>
                    </InspectorSection>
                  </div>

                  <div className="flex items-center gap-2 border-t bg-background px-5 py-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 text-muted-foreground"
                      disabled={!overrides[adjusting.id] && !crops[adjusting.id]}
                      onClick={() => {
                        setCrops((prev) => without(prev, adjusting.id));
                        setOverrides((prev) => without(prev, adjusting.id));
                      }}
                    >
                      <RotateCcw className="h-4 w-4" />
                      Reset
                    </Button>

                    <div className="ml-auto flex gap-2">
                      <Button variant="outline" onClick={() => handleOpenChange(false)}>
                        Cancel
                      </Button>
                      <Button onClick={backToMockups}>Done</Button>
                    </div>
                  </div>
                </aside>
                </div>
              </>
            )}
        </div>

        {/* Footer (the adjust view has its own, in the inspector) */}
        {step === "mockups" && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3">
              <Button
                variant="outline"
                disabled={chosen.length === 0 || !!progress}
                onClick={() => {
                  urlsRef.current.forEach((url) => URL.revokeObjectURL(url));
                  urlsRef.current = [];
                  setPosters({});
                  setOverrides({});
                  setCrops({});
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Clear posters
              </Button>

              <Button
                disabled={chosen.length === 0 || !!progress}
                onClick={handleGenerate}
              >
                {progress ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {progress}
                  </>
                ) : (
                  `Generate ${chosen.length} ${chosen.length === 1 ? "image" : "images"}`
                )}
              </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
