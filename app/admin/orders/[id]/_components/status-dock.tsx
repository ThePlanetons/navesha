"use client";

import { useRef } from "react";

import {
  CircleX,
  Clock3,
  Home,
  Package,
  RotateCcw,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from "framer-motion";

import { cn } from "@/lib/utils";

import { ACTION_LABEL, canMove, FLOW, NEXT_STEP, statusMeta, type OrderStatus } from "../../statuses";

const ICONS: Record<OrderStatus, LucideIcon> = {
  pending: Clock3,
  paid: Wallet,
  processing: Package,
  shipped: Truck,
  delivered: Home,
  cancelled: CircleX,
  failed: CircleX,
  refunded: RotateCcw,
};

/** Sizes as in the motion-primitives dock: equal padding above and below the icons. */
const ICON = 40;
const MAGNIFIED = 60;
const PAD = 12;

const MAIN: OrderStatus[] = ["pending", ...FLOW];
const SIDE: OrderStatus[] = ["cancelled", "refunded"];

type Props = {
  status: OrderStatus;
  paid: boolean;
  onMove: (to: OrderStatus) => void;
};

/**
 * The order's status as a dock: the current status has a dot under it,
 * steps already done are tinted, and the moves allowed from here can be
 * clicked. Icons grow under the mouse like the macOS dock.
 */
export function StatusDock({ status, paid, onMove }: Props) {
  const mouseX = useMotionValue(Infinity);

  const reached = MAIN.indexOf(status);
  const next = NEXT_STEP[status]?.to;

  const item = (to: OrderStatus) => {
    const allowed = canMove(status, to) && (to !== "refunded" || paid);
    const done = MAIN.includes(to) && reached >= 0 && MAIN.indexOf(to) < reached;

    return (
      <DockIcon
        key={to}
        mouseX={mouseX}
        icon={ICONS[to]}
        label={to === status ? statusMeta(to).label : allowed ? ACTION_LABEL[to] : statusMeta(to).label}
        hint={to === status ? "Current status" : allowed ? "Click to move here" : done ? "Done" : "Not available now"}
        current={to === status}
        done={done}
        allowed={allowed}
        suggested={to === next}
        danger={SIDE.includes(to)}
        onClick={() => onMove(to)}
      />
    );
  };

  return (
    <div className="pointer-events-none sticky bottom-4 z-30 flex h-[5.25rem] items-end justify-center print:hidden">
      <motion.div
        // The glass keeps its size; only the icons grow, rising out of the top.
        style={{ height: ICON + PAD * 2, paddingBottom: PAD }}
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className={cn(
          "pointer-events-auto flex items-end gap-3 rounded-2xl px-4",
          // Glass: translucent, blurred and saturated, with a light top edge.
          "border border-white/50 bg-white/35 backdrop-blur-xl backdrop-saturate-150",
          "shadow-[0_10px_40px_-10px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.7)]",
          "dark:border-white/10 dark:bg-neutral-900/40"
        )}
      >
        {MAIN.map(item)}
        <span className="h-8 w-px self-center bg-black/10" />
        {(status === "failed" ? (["failed", ...SIDE] as OrderStatus[]) : SIDE).map(item)}
      </motion.div>
    </div>
  );
}

function DockIcon({
  mouseX,
  icon: Icon,
  label,
  hint,
  current,
  done,
  allowed,
  suggested,
  danger,
  onClick,
}: {
  mouseX: MotionValue<number>;
  icon: LucideIcon;
  label: string;
  hint: string;
  current: boolean;
  done: boolean;
  allowed: boolean;
  suggested: boolean;
  danger: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  const distance = useTransform(mouseX, (x) => {
    const box = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return x - box.x - box.width / 2;
  });
  const size = useSpring(useTransform(distance, [-150, 0, 150], [ICON, MAGNIFIED, ICON]), {
    mass: 0.1,
    stiffness: 180,
    damping: 14,
  });
  const iconSize = useTransform(size, (s) => s * 0.42);

  return (
    <div className="group relative flex items-end">
      {/* Label above, like the macOS dock */}
      <span className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-neutral-900/90 px-2.5 py-1 text-center text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
        {label}
        <span className="block text-[10px] font-normal text-white/60">{hint}</span>
      </span>

      <motion.button
        ref={ref}
        type="button"
        style={{ width: size, height: size }}
        disabled={!allowed}
        onClick={onClick}
        aria-label={label}
        className={cn(
          "relative grid place-items-center rounded-[28%] shadow-md transition-colors",
          current && "bg-gradient-to-b from-red-400 to-red-600 text-white shadow-red-500/40",
          !current && done && "bg-gradient-to-b from-white to-red-50 text-red-500 ring-1 ring-red-100",
          !current && !done && allowed && !danger && "cursor-pointer bg-gradient-to-b from-white to-neutral-100 text-neutral-800 ring-1 ring-black/5",
          !current && !done && allowed && danger && "cursor-pointer bg-gradient-to-b from-white to-red-50 text-red-600 ring-1 ring-red-200",
          !current && !done && !allowed && "cursor-not-allowed bg-neutral-100/70 text-neutral-400 opacity-60 shadow-none"
        )}
      >
        {suggested && <span className="absolute inset-0 animate-ping rounded-[28%] ring-2 ring-red-400/60 [animation-duration:2s]" />}
        <motion.span style={{ width: iconSize, height: iconSize }} className="grid place-items-center">
          <Icon className="h-full w-full" strokeWidth={1.8} />
        </motion.span>
      </motion.button>

      {/* Running-app dot, inside the bottom padding */}
      {current && <span className="absolute -bottom-[7px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-neutral-800" />}
    </div>
  );
}
