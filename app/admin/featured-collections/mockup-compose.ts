"use client";

import { useEffect, useState } from "react";

import { PosterArea } from "./type";

export type Size = { width: number; height: number };

export type FitMode = "cover" | "contain";

/**
 * How the poster sits inside its area.
 * - left/right/top/bottom (0–1): how much is trimmed off each edge of the
 *   poster image itself.
 * - zoom 1 = plain fill/fit of the trimmed poster; x and y (0–1) pan it
 *   like CSS object-position (0.5 = centered).
 */
export type Crop = {
  zoom: number;
  x: number;
  y: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export const DEFAULT_CROP: Crop = {
  zoom: 1,
  x: 0.5,
  y: 0.5,
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
};

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** Most that can be trimmed off one edge. */
export const MAX_TRIM = 0.45;

/** Keeps at least 10% of the poster on each axis. */
export function clampTrim(crop: Crop): Crop {
  const left = clamp(crop.left, 0, MAX_TRIM);
  const top = clamp(crop.top, 0, MAX_TRIM);

  return {
    ...crop,
    left,
    top,
    right: clamp(crop.right, 0, Math.min(MAX_TRIM, 0.9 - left)),
    bottom: clamp(crop.bottom, 0, Math.min(MAX_TRIM, 0.9 - top)),
  };
}

/** Width / height of the poster after its edges are trimmed. */
export const trimmedAspect = (posterAspect: number, crop: Crop) =>
  (posterAspect * (1 - crop.left - crop.right)) / (1 - crop.top - crop.bottom);

/**
 * The trimmed poster's box relative to its area, in fractions of the area
 * (values outside 0–1 are the parts cropped away).
 */
export function posterBox(
  areaAspect: number,
  fullPosterAspect: number,
  fit: FitMode,
  crop: Crop
) {
  const posterAspect = trimmedAspect(fullPosterAspect, crop);
  const posterIsWider = posterAspect > areaAspect;
  const matchHeight = fit === "cover" ? posterIsWider : !posterIsWider;

  const width = (matchHeight ? posterAspect / areaAspect : 1) * crop.zoom;
  const height = (matchHeight ? 1 : areaAspect / posterAspect) * crop.zoom;

  return {
    width,
    height,
    left: (1 - width) * crop.x,
    top: (1 - height) * crop.y,
  };
}

/** Pixel aspect ratio (width / height) of an area on a mockup. */
export const areaAspect = (area: PosterArea, mockup: Size) =>
  (area.width * mockup.width) / (area.height * mockup.height);

/** Longest side of a generated mockup image, in pixels. */
const MAX_OUTPUT_SIDE = 2000;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();

    // Needed so the canvas is not tainted and can be exported.
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load image: ${src}`));
    img.src = src;
  });
}

/** Natural size of an image URL, or null while loading. */
export function useImageSize(src: string | null | undefined) {
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    setSize(null);

    if (!src) return;

    let cancelled = false;

    loadImage(src)
      .then((img) => {
        if (!cancelled) {
          setSize({ width: img.naturalWidth, height: img.naturalHeight });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [src]);

  return size;
}

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

/** Keeps an area inside the image (all values 0–1). */
export function normalizeArea(area: PosterArea): PosterArea {
  const width = clamp(area.width, 0.01, 1);
  const height = clamp(area.height, 0.01, 1);

  return {
    width,
    height,
    x: clamp(area.x, 0, 1 - width),
    y: clamp(area.y, 0, 1 - height),
  };
}

export function centerArea(area: PosterArea): PosterArea {
  return {
    ...area,
    x: (1 - area.width) / 2,
    y: (1 - area.height) / 2,
  };
}

/**
 * Centered area with the given pixel aspect ratio (width / height),
 * taking about half the mockup's height.
 */
export function autoArea(mockup: Size, aspect: number): PosterArea {
  const mockupAspect = mockup.width / mockup.height;

  let height = 0.5;
  let width = (height * aspect) / mockupAspect;

  if (width > 0.6) {
    width = 0.6;
    height = (width * mockupAspect) / aspect;
  }

  return centerArea({ x: 0, y: 0, width, height });
}

/**
 * Resizes an area to a pixel aspect ratio, keeping its center and
 * height (shrinking if it would no longer fit).
 */
export function withAspect(
  area: PosterArea,
  mockup: Size,
  aspect: number
): PosterArea {
  const mockupAspect = mockup.width / mockup.height;

  let height = area.height;
  let width = (height * aspect) / mockupAspect;

  if (width > 1) {
    width = 1;
    height = (width * mockupAspect) / aspect;
  }

  const cx = area.x + area.width / 2;
  const cy = area.y + area.height / 2;

  return normalizeArea({
    width,
    height,
    x: cx - width / 2,
    y: cy - height / 2,
  });
}

/** A tiny fingerprint of an image, used to find which mockup it came from. */
export type ImageSignature = { aspect: number; pixels: Uint8ClampedArray };

const SIGNATURE_SIZE = 24;

export async function imageSignature(src: string): Promise<ImageSignature> {
  const img = await loadImage(src);

  const canvas = document.createElement("canvas");

  canvas.width = SIGNATURE_SIZE;
  canvas.height = SIGNATURE_SIZE;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  if (!ctx) throw new Error("Canvas is not supported in this browser");

  ctx.drawImage(img, 0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE);

  return {
    aspect: img.naturalWidth / img.naturalHeight,
    pixels: ctx.getImageData(0, 0, SIGNATURE_SIZE, SIGNATURE_SIZE).data,
  };
}

/**
 * How different two images are (0 = identical). Uses the median pixel
 * difference, so a poster covering part of a mockup photo barely counts:
 * a generated image still scores near 0 against its own mockup.
 * Returns Infinity when the shapes differ.
 */
export function signatureDistance(a: ImageSignature, b: ImageSignature) {
  if (Math.abs(a.aspect - b.aspect) / b.aspect > 0.02) return Infinity;

  const diffs: number[] = [];

  for (let i = 0; i < a.pixels.length; i += 4) {
    diffs.push(
      (Math.abs(a.pixels[i] - b.pixels[i]) +
        Math.abs(a.pixels[i + 1] - b.pixels[i + 1]) +
        Math.abs(a.pixels[i + 2] - b.pixels[i + 2])) /
        3
    );
  }

  diffs.sort((x, y) => x - y);

  return diffs[Math.floor(diffs.length / 2)];
}

/** Below this, an image is taken to be made from that mockup. */
export const SIGNATURE_MATCH = 10;

/** Draws the poster into the mockup's area and returns a JPEG. */
export async function composeMockup(
  mockup: HTMLImageElement,
  poster: HTMLImageElement,
  area: PosterArea,
  fit: FitMode,
  crop: Crop = DEFAULT_CROP
): Promise<Blob> {
  const scale = Math.min(
    1,
    MAX_OUTPUT_SIDE / Math.max(mockup.naturalWidth, mockup.naturalHeight)
  );

  const canvas = document.createElement("canvas");

  canvas.width = Math.round(mockup.naturalWidth * scale);
  canvas.height = Math.round(mockup.naturalHeight * scale);

  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Canvas is not supported in this browser");

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(mockup, 0, 0, canvas.width, canvas.height);

  const rx = area.x * canvas.width;
  const ry = area.y * canvas.height;
  const rw = area.width * canvas.width;
  const rh = area.height * canvas.height;

  const box = posterBox(
    rw / rh,
    poster.naturalWidth / poster.naturalHeight,
    fit,
    crop
  );

  // Source: the poster minus its trimmed edges.
  const pw = poster.naturalWidth;
  const ph = poster.naturalHeight;

  // Clip to the area so the cropped-away parts are not drawn.
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();
  ctx.drawImage(
    poster,
    crop.left * pw,
    crop.top * ph,
    (1 - crop.left - crop.right) * pw,
    (1 - crop.top - crop.bottom) * ph,
    rx + box.left * rw,
    ry + box.top * rh,
    box.width * rw,
    box.height * rh
  );
  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not create image")),
      "image/jpeg",
      0.9
    );
  });
}
