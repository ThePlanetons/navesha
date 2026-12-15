"use client";

import { ReactNode } from "react";

import {
  Crosshair,
  Hand,
  Maximize2,
  Mouse,
  Move,
  Scissors,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import { Crop } from "./mockup-compose";
import { PosterArea } from "./type";

export const hasTrim = (crop: Crop) =>
  crop.left > 0 || crop.right > 0 || crop.top > 0 || crop.bottom > 0;

/** What each gesture on the stage does. */
export const GESTURES = [
  { icon: Hand, action: "Drag image", result: "Reposition" },
  { icon: Move, action: "Drag grip", result: "Move on wall" },
  { icon: Maximize2, action: "Corners", result: "Resize" },
  { icon: Scissors, action: "Side handles", result: "Trim" },
  { icon: Mouse, action: "Scroll", result: "Zoom" },
];

const percent = (value: number) => `${Math.max(0, Math.round(value * 100))}%`;

/** Two values within half a percent count as equal (centered). */
const same = (a: number, b: number) => Math.abs(a - b) < 0.005;

export function InspectorSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2.5">
      <div className="flex h-5 items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border px-2 py-1.5 transition-colors ${
        highlight ? "border-primary/30 bg-primary/5" : "bg-background"
      }`}
    >
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold tabular-nums">{percent(value)}</div>
    </div>
  );
}

/** A mini map of the poster on the mockup, with its gaps to each edge. */
export function PlacementPanel({
  area,
  mockupAspect,
  onCenter,
}: {
  area: PosterArea;
  mockupAspect: number;
  onCenter: () => void;
}) {
  const right = 1 - area.x - area.width;
  const bottom = 1 - area.y - area.height;

  const centeredX = same(area.x, right);
  const centeredY = same(area.y, bottom);

  return (
    <InspectorSection
      title="Placement"
      action={
        centeredX && centeredY ? (
          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600">
            Centered
          </span>
        ) : null
      }
    >
      <div className="flex gap-3">
        {/* Mini map */}
        <div
          className="relative w-20 shrink-0 self-start overflow-hidden rounded-md border bg-gradient-to-b from-muted to-muted/40"
          style={{ aspectRatio: mockupAspect }}
        >
          <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
          <div
            className="absolute rounded-[2px] bg-primary shadow-sm"
            style={{
              left: `${area.x * 100}%`,
              top: `${area.y * 100}%`,
              width: `${area.width * 100}%`,
              height: `${area.height * 100}%`,
            }}
          />
        </div>

        <div className="grid flex-1 grid-cols-2 gap-1.5">
          <Stat label="Left" value={area.x} highlight={centeredX} />
          <Stat label="Right" value={right} highlight={centeredX} />
          <Stat label="Top" value={area.y} highlight={centeredY} />
          <Stat label="Bottom" value={bottom} highlight={centeredY} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          Width{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {percent(area.width)}
          </span>{" "}
          of the mockup
        </span>

        <Button
          size="sm"
          variant="outline"
          className="h-8"
          disabled={centeredX && centeredY}
          onClick={onCenter}
        >
          <Crosshair className="h-3.5 w-3.5" />
          Center
        </Button>
      </div>
    </InspectorSection>
  );
}
