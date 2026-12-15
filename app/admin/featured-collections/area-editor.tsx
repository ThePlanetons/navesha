"use client";

import { ReactNode, useEffect, useRef, useState } from "react";

import { Move } from "lucide-react";
import { Rnd } from "react-rnd";

import { normalizeArea } from "./mockup-compose";
import { PosterArea } from "./type";

type Props = {
  imageUrl: string;
  imageAlt: string;
  area: PosterArea;
  onChange: (area: PosterArea) => void;
  /** true keeps the current shape; a number locks to that width/height ratio. */
  lockAspectRatio?: boolean | number;
  /** Freezes the rectangle so its children can take the pointer. */
  locked?: boolean;
  /** Resize from the corners only, leaving the sides to the children. */
  cornersOnly?: boolean;
  /**
   * Move the rectangle only by a grip above (or below) it, leaving drags
   * inside to the children.
   */
  moveHandle?: boolean;
  /** No border or rounding: the image fills its container edge to edge. */
  bare?: boolean;
  /** Exact display size of the image, in pixels. */
  imageSize?: { width: number; height: number };
  className?: string;
  children?: ReactNode;
};

/** Children with this class take the pointer instead of moving the rectangle. */
export const NO_DRAG = "area-editor-no-drag";

const MOVE_HANDLE = "area-editor-move-handle";

/** Snap distance to the center lines, in screen pixels. */
const SNAP = 8;

const handle = (
  <div className="absolute inset-0 m-auto h-3 w-3 rounded-full border-2 border-blue-500 bg-white shadow" />
);

/**
 * Shows an image with a draggable, resizable rectangle on it.
 * The rectangle is stored as fractions of the image, so it is the same
 * at any display size.
 */
export default function AreaEditor({
  imageUrl,
  imageAlt,
  area,
  onChange,
  lockAspectRatio = false,
  locked = false,
  cornersOnly = false,
  moveHandle = false,
  bare = false,
  imageSize,
  className = "max-h-[60vh]",
  children,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);

  const [box, setBox] = useState({ width: 0, height: 0 });
  const [guides, setGuides] = useState({ vertical: false, horizontal: false });
  // Moving or resizing the rectangle right now.
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = boxRef.current;

    if (!el) return;

    const observer = new ResizeObserver(() => {
      setBox({ width: el.clientWidth, height: el.clientHeight });
    });

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const toArea = (x: number, y: number, width: number, height: number) =>
    normalizeArea({
      x: x / box.width,
      y: y / box.height,
      width: width / box.width,
      height: height / box.height,
    });

  const pxWidth = area.width * box.width;
  const pxHeight = area.height * box.height;

  return (
    <div className="flex justify-center">
      <div ref={boxRef} className="relative inline-block max-w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={imageAlt}
          crossOrigin="anonymous"
          draggable={false}
          className={`block select-none ${
            // A ring, not a border: it takes no space, so the measured box is
            // exactly the image and the area fractions line up with it.
            bare ? "" : "w-auto max-w-full rounded-xl ring-1 ring-border"
          } ${className}`}
          style={imageSize}
        />

        {/* Whole-pixel positions so both guides render equally thin */}
        {guides.vertical && (
          <div
            className="pointer-events-none absolute inset-y-0 z-50 w-px bg-blue-500"
            style={{ left: Math.round(box.width / 2) }}
          />
        )}

        {guides.horizontal && (
          <div
            className="pointer-events-none absolute inset-x-0 z-50 h-px bg-blue-500"
            style={{ top: Math.round(box.height / 2) }}
          />
        )}

        {/* Where the poster sits on the mockup, while moving or resizing */}
        {active && (
          <div
            className={`pointer-events-none absolute left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-black/75 px-3 py-1 text-xs font-medium text-white tabular-nums ${
              area.y < 0.12 ? "bottom-2" : "top-2"
            }`}
          >
            {(
              [
                ["Left", area.x],
                ["Right", 1 - area.x - area.width],
                ["Top", area.y],
                ["Bottom", 1 - area.y - area.height],
              ] as const
            ).map(([label, value]) => (
              <span key={label}>
                <span className="text-white/60">{label}</span>{" "}
                {Math.max(0, Math.round(value * 100))}%
              </span>
            ))}
            <span className="text-white/40">|</span>
            <span>
              <span className="text-white/60">Width</span>{" "}
              {Math.round(area.width * 100)}%
            </span>
          </div>
        )}

        {box.width > 0 && (
          <Rnd
            bounds="parent"
            lockAspectRatio={lockAspectRatio}
            disableDragging={locked}
            enableResizing={
              locked
                ? false
                : cornersOnly
                  ? { topLeft: true, topRight: true, bottomLeft: true, bottomRight: true }
                  : true
            }
            cancel={`.${NO_DRAG}`}
            dragHandleClassName={moveHandle ? MOVE_HANDLE : undefined}
            position={{ x: area.x * box.width, y: area.y * box.height }}
            size={{ width: pxWidth, height: pxHeight }}
            className={`outline-2 ${locked ? "outline-dashed outline-amber-500" : "outline-solid outline-blue-500"}`}
            resizeHandleComponent={locked ? undefined : {
              topLeft: handle,
              topRight: handle,
              bottomLeft: handle,
              bottomRight: handle,
            }}
            onDrag={(_e, d) => {
              let x = d.x;
              let y = d.y;

              const vertical =
                Math.abs(x + pxWidth / 2 - box.width / 2) <= SNAP;
              const horizontal =
                Math.abs(y + pxHeight / 2 - box.height / 2) <= SNAP;

              if (vertical) x = (box.width - pxWidth) / 2;
              if (horizontal) y = (box.height - pxHeight) / 2;

              setGuides({ vertical, horizontal });
              onChange(toArea(x, y, pxWidth, pxHeight));
            }}
            onDragStart={() => setActive(true)}
            onDragStop={() => {
              setActive(false);
              setGuides({ vertical: false, horizontal: false });
            }}
            onResizeStart={() => setActive(true)}
            onResizeStop={() => setActive(false)}
            onResize={(_e, _dir, ref, _delta, position) => {
              onChange(
                toArea(
                  position.x,
                  position.y,
                  ref.offsetWidth,
                  ref.offsetHeight
                )
              );
            }}
          >
            <div className="relative h-full w-full overflow-hidden">
              {children}
            </div>

            {moveHandle && !locked && (
              <div
                title="Drag to move the poster"
                className={`${MOVE_HANDLE} absolute left-1/2 z-20 flex h-7 w-7 -translate-x-1/2 cursor-move items-center justify-center rounded-full border-2 border-blue-500 bg-white text-blue-600 shadow-md transition-transform hover:scale-110 ${
                  // Above the frame, unless there is no room there.
                  area.y * box.height < 40 ? "-bottom-2 translate-y-full" : "-top-2 -translate-y-full"
                }`}
              >
                <Move className="h-3.5 w-3.5" />
              </div>
            )}
          </Rnd>
        )}
      </div>
    </div>
  );
}
