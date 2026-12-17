"use client";

import Image from "next/image";

import { useCallback, useEffect, useRef, useState } from "react";

import { ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import type { StorefrontImage } from "../../../actions";

/** Main image with thumbnails, arrows, swipe, keys, and a full-screen view. */
export default function ProductGallery({ images, name }: { images: StorefrontImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchX = useRef<number | null>(null);

  const count = images.length;
  const go = useCallback((step: number) => setIndex((i) => (i + step + count) % count), [count]);

  useEffect(() => {
    if (!zoomed) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed, go]);

  if (count === 0) {
    return (
      <div className="flex aspect-[4/5] flex-col items-center justify-center gap-3 rounded-[2rem] bg-muted text-muted-foreground">
        <ImageOff className="h-10 w-10" />
        <span className="text-sm">Photos coming soon</span>
      </div>
    );
  }

  const current = images[index];

  const swipe = {
    onTouchStart: (event: React.TouchEvent) => (touchX.current = event.touches[0].clientX),
    onTouchEnd: (event: React.TouchEvent) => {
      if (touchX.current === null) return;
      const delta = event.changedTouches[0].clientX - touchX.current;
      if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
      touchX.current = null;
    },
  };

  return (
    // The main photo sets the height; on desktop the thumbnails scroll beside it.
    <div className="relative flex flex-col-reverse gap-3 lg:block">
      {/* Thumbnails */}
      {count > 1 && (
        <div className="flex gap-3 overflow-x-auto p-1 no-scrollbar lg:absolute lg:inset-y-0 lg:left-0 lg:w-[5.5rem] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-xl ring-2 ring-offset-2 transition lg:w-full",
                i === index ? "ring-red-500" : "ring-transparent opacity-70 hover:opacity-100"
              )}
            >
              <Image src={image.image_url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Main */}
      <div
        className={cn("group relative overflow-hidden rounded-[2rem] bg-muted ring-1 ring-black/5", count > 1 && "lg:ml-[6.5rem]")}
        {...swipe}
      >
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="relative block aspect-[4/5] w-full cursor-zoom-in"
          aria-label="View full screen"
        >
          {images.map((image, i) => (
            <Image
              key={image.id}
              src={image.image_url}
              alt={i === 0 ? name : `${name}, photo ${i + 1}`}
              fill
              priority={i === 0}
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={cn(
                "object-cover transition-opacity duration-500",
                i === index ? "opacity-100" : "opacity-0"
              )}
            />
          ))}
        </button>

        <span className="pointer-events-none absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-neutral-800 opacity-0 shadow-sm backdrop-blur transition group-hover:opacity-100">
          <Maximize2 className="h-4 w-4" />
        </span>

        {count > 1 && (
          <>
            <Arrow side="left" onClick={() => go(-1)} />
            <Arrow side="right" onClick={() => go(1)} />

            <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {/* Full screen */}
      <Dialog open={zoomed} onOpenChange={setZoomed}>
        <DialogContent
          showCloseButton={false}
          className="h-[100dvh] max-h-none w-screen max-w-none rounded-none border-0 bg-black/95 p-0 sm:max-w-none"
        >
          <DialogTitle className="sr-only">{name}</DialogTitle>

          <div className="relative h-full w-full" {...swipe}>
            <Image src={current.image_url} alt={name} fill sizes="100vw" className="object-contain" />

            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>

            {count > 1 && (
              <>
                <Arrow side="left" onClick={() => go(-1)} dark />
                <Arrow side="right" onClick={() => go(1)} dark />
                <span className="absolute bottom-6 left-1/2 -translate-x-1/2 text-sm text-white/70">
                  {index + 1} / {count}
                </span>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Arrow({ side, onClick, dark }: { side: "left" | "right"; onClick: () => void; dark?: boolean }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={cn(
        "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full shadow-sm backdrop-blur transition",
        side === "left" ? "left-4" : "right-4",
        dark
          ? "bg-white/10 text-white hover:bg-white/20"
          : "bg-white/90 text-neutral-800 opacity-0 hover:bg-white group-hover:opacity-100 max-lg:opacity-100"
      )}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}
