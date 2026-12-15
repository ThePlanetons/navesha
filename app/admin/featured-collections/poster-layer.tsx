"use client";

import { useEffect, useRef, useState } from "react";

import { NO_DRAG } from "./area-editor";
import {
  clamp,
  clampTrim,
  Crop,
  FitMode,
  MAX_ZOOM,
  MIN_ZOOM,
  posterBox,
} from "./mockup-compose";

type Props = {
  src: string;
  /** Pixel width / height of the area the poster fills. */
  areaAspect: number;
  posterAspect: number;
  fit: FitMode;
  crop: Crop;
  /**
   * When set, the poster is editable: drag to reposition the image inside
   * its frame, scroll to zoom, drag a side handle to trim that edge.
   */
  onCropChange?: (crop: Crop) => void;
};

type Edge = "left" | "right" | "top" | "bottom";

const HANDLES: { edge: Edge; className: string; cursor: string }[] = [
  { edge: "left", className: "left-0 top-1/2 -translate-y-1/2 h-14 w-5", cursor: "ew-resize" },
  { edge: "right", className: "right-0 top-1/2 -translate-y-1/2 h-14 w-5", cursor: "ew-resize" },
  { edge: "top", className: "top-0 left-1/2 -translate-x-1/2 h-5 w-14", cursor: "ns-resize" },
  { edge: "bottom", className: "bottom-0 left-1/2 -translate-x-1/2 h-5 w-14", cursor: "ns-resize" },
];

/** A poster placed inside its area, laid out like composeMockup draws it. */
export default function PosterLayer({
  src,
  areaAspect,
  posterAspect,
  fit,
  crop,
  onCropChange,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Pan: where the drag started. Trim: the last pointer position.
  const panRef = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const trimRef = useRef<{ edge: Edge; x: number; y: number } | null>(null);

  const [trimming, setTrimming] = useState<Edge | null>(null);
  const [panning, setPanning] = useState(false);

  const box = posterBox(areaAspect, posterAspect, fit, crop);

  // Share of the poster kept after trimming, per axis.
  const keptX = 1 - crop.left - crop.right;
  const keptY = 1 - crop.top - crop.bottom;

  // Kept in a ref so the wheel listener always sees the latest values.
  const latest = useRef({ crop, onCropChange });

  useEffect(() => {
    latest.current = { crop, onCropChange };
  });

  const editable = !!onCropChange;

  useEffect(() => {
    const el = ref.current;

    if (!el || !editable) return;

    // Native listener: React's wheel handler is passive and cannot
    // stop the dialog from scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();

      const { crop, onCropChange } = latest.current;

      onCropChange?.({
        ...crop,
        zoom: clamp(crop.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08), MIN_ZOOM, MAX_ZOOM),
      });
    };

    el.addEventListener("wheel", onWheel, { passive: false });

    return () => el.removeEventListener("wheel", onWheel);
  }, [editable]);

  /** Moves the dragged edge by the pointer's movement since last time. */
  const trimBy = (edge: Edge, dx: number, dy: number) => {
    if (!onCropChange || !ref.current) return;

    const { clientWidth: w, clientHeight: h } = ref.current;

    // On-screen size of the whole (untrimmed) poster.
    const fullWidth = (box.width * w) / keptX;
    const fullHeight = (box.height * h) / keptY;

    const next = { ...crop };

    // Dragging an edge inward trims more; outward gives it back.
    if (edge === "left") next.left += dx / fullWidth;
    if (edge === "right") next.right -= dx / fullWidth;
    if (edge === "top") next.top += dy / fullHeight;
    if (edge === "bottom") next.bottom -= dy / fullHeight;

    onCropChange(clampTrim(next));
  };

  // The image can move only where it overflows its frame.
  const pannable = Math.abs(1 - box.width) > 0.002 || Math.abs(1 - box.height) > 0.002;

  const cursor = !editable
    ? "pointer-events-none"
    : `${NO_DRAG} touch-none ${pannable ? "cursor-grab active:cursor-grabbing" : ""}`;

  return (
    <div
      ref={ref}
      className={`absolute inset-0 overflow-hidden ${cursor}`}
      onPointerDown={(e) => {
        if (!editable || e.button !== 0) return;

        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        panRef.current = { x: e.clientX, y: e.clientY, crop };
        setPanning(true);
      }}
      onPointerMove={(e) => {
        const start = panRef.current;

        if (!start || !onCropChange || !ref.current) return;

        const { clientWidth: w, clientHeight: h } = ref.current;

        // left = (1 - width) * x, so moving by dx pixels changes x by
        // dx / ((1 - width) * areaWidth).
        const spanX = (1 - box.width) * w;
        const spanY = (1 - box.height) * h;

        onCropChange({
          ...start.crop,
          x:
            Math.abs(spanX) < 0.5
              ? start.crop.x
              : clamp(start.crop.x + (e.clientX - start.x) / spanX),
          y:
            Math.abs(spanY) < 0.5
              ? start.crop.y
              : clamp(start.crop.y + (e.clientY - start.y) / spanY),
        });
      }}
      onPointerUp={() => {
        panRef.current = null;
        setPanning(false);
      }}
      onPointerCancel={() => {
        panRef.current = null;
        setPanning(false);
      }}
    >
      {/* The trimmed poster: a window onto the full image, which is
          shifted and enlarged so only the kept part shows. */}
      <div
        className="pointer-events-none absolute overflow-hidden"
        style={{
          left: `${box.left * 100}%`,
          top: `${box.top * 100}%`,
          width: `${box.width * 100}%`,
          height: `${box.height * 100}%`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Poster"
          draggable={false}
          className="absolute max-w-none select-none"
          style={{
            left: `${(-crop.left / keptX) * 100}%`,
            top: `${(-crop.top / keptY) * 100}%`,
            width: `${100 / keptX}%`,
            height: `${100 / keptY}%`,
          }}
        />
      </div>

      {editable && panning && pannable && (
        <>
          {/* Rule-of-thirds guide */}
          <div className="pointer-events-none absolute inset-0 opacity-60">
            {[1, 2].map((i) => (
              <div key={`v${i}`} className="absolute inset-y-0 w-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.5)]" style={{ left: `${(i * 100) / 3}%` }} />
            ))}
            {[1, 2].map((i) => (
              <div key={`h${i}`} className="absolute inset-x-0 h-px bg-white/70 shadow-[0_0_1px_rgba(0,0,0,0.5)]" style={{ top: `${(i * 100) / 3}%` }} />
            ))}
          </div>
        </>
      )}

      {/* Side handles trim that edge of the poster */}
      {editable &&
        !panning &&
        HANDLES.map((handle) => {
          const vertical = handle.edge === "left" || handle.edge === "right";

          return (
            <div
              key={handle.edge}
              role="slider"
              aria-label={`Trim ${handle.edge}`}
              aria-valuenow={Math.round(crop[handle.edge] * 100)}
              title={`Drag to trim the ${handle.edge}`}
              className={`${NO_DRAG} group absolute z-10 flex items-center justify-center ${handle.className}`}
              style={{ cursor: handle.cursor }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                trimRef.current = { edge: handle.edge, x: e.clientX, y: e.clientY };
                setTrimming(handle.edge);
              }}
              onPointerMove={(e) => {
                const last = trimRef.current;

                if (!last) return;

                e.stopPropagation();
                trimBy(last.edge, e.clientX - last.x, e.clientY - last.y);
                trimRef.current = { ...last, x: e.clientX, y: e.clientY };
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                trimRef.current = null;
                setTrimming(null);
              }}
            >
              <span
                className={`block rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.5)] ring-1 ring-black/10 transition-transform group-hover:scale-110 ${vertical ? "h-8 w-1.5" : "h-1.5 w-8"}`}
              />
            </div>
          );
        })}

      {/* Live readout while trimming */}
      {trimming && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white tabular-nums">
          Trim {trimming} {Math.round(crop[trimming] * 100)}%
        </div>
      )}
    </div>
  );
}
