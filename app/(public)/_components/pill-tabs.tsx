"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { motion } from "framer-motion";

export type NavItem = {
  label: string;
  value: string;
  href?: string;
};

type Props = {
  items: NavItem[];
  value?: string;
  onChange?: (val: string) => void;
  size?: "sm" | "md" | "lg";
  id?: string;
};

const SIZE_STYLES = {
  sm: "px-3 py-1",
  md: "px-4 py-1.5",
  lg: "px-[18px] py-2",
};

export default function PillTabs({ items, value, onChange, size = "md" }: Props) {
  const router = useRouter();
  const [internalActive, setInternalActive] = useState(items[0]?.value);
  const active = value ?? internalActive;

  const handleChange = (item: NavItem) => {
    if (value === undefined) setInternalActive(item.value);
    onChange?.(item.value);
    if (item.href) router.push(item.href);
  };

  return (
    <div className="flex flex-wrap gap-3">
      {items.map((item) => {
        const isActive = active === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => handleChange(item)}
            aria-pressed={isActive}
            className={`relative cursor-pointer overflow-hidden rounded-full text-sm font-medium tracking-wider antialiased transition-colors md:text-[15px] ${SIZE_STYLES[size]} ${
              isActive ? "" : "bg-gray-200 hover:bg-gray-300/80"
            }`}
          >
            {/* The active fill drops in from the top, like the navbar. */}
            {isActive && (
              <motion.span
                initial={{ y: "-100%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 z-0 rounded-full bg-red-500"
              />
            )}
            <span className={`relative z-10 transition-colors ${isActive ? "text-white" : ""}`}>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
